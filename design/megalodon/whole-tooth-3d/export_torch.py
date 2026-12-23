#!/usr/bin/env python3
"""Export gallery data from the accepted ParOSol whole-tooth HDF5 solution.

Native HEX8 cells are the solved elements. Six tetrahedra per occupied voxel
are an implicit, conforming Freudenthal subdivision for 3D visualization.
"""

import argparse
import gzip
import hashlib
import itertools
import json
from pathlib import Path

import h5py
import numpy as np


BLOCK = 1_048_576
SUMMARY_STATUS = 'native_parosol_saved_field_verified'
FULL_GRID_ZYX = (2886, 1903, 746)
FULL_COUNTS = (967_429_317, 982_551_883, 2_947_655_649, 2_932_400_325, 382_161)
COLUMNS = ['x_index', 'y_index', 'z_index', 'occupied', 'mean_stress_MPa',
           'constraint_count', 'load_count', 'active_dofs', 'max_stress_MPa',
           'voxel_boundary_triangles', 'load_x_N', 'load_y_N', 'load_z_N']
SZ = np.dtype([('node_zyx_flat', '<u4'), ('displacement_mm_xyz', '<f8', (3,))])
SC = np.dtype([('cell_zyx_flat', '<u4'), ('von_mises_MPa', '<f8')])
BC = np.dtype([('z', '<u2'), ('y', '<u2'), ('x', '<u2'),
               ('component', '<u2'), ('value', '<f4')])


def chunks(size):
    for start in range(0, size, BLOCK):
        yield slice(start, min(size, start + BLOCK))


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def write_json(directory, name, record):
    path = directory / name
    partial = path.with_name(path.name + '.partial')
    with partial.open('x') as stream:
        json.dump(record, stream, allow_nan=False, separators=(',', ':'))
        stream.write('\n')
    partial.rename(path)
    return path


def write_binary(directory, name, data):
    path = directory / name
    partial = path.with_name(path.name + '.partial')
    with partial.open('xb') as stream:
        with gzip.GzipFile(filename='', fileobj=stream, mode='wb', mtime=0, compresslevel=3) as zipped:
            zipped.write(memoryview(np.ascontiguousarray(data)).cast('B'))
    partial.rename(path)
    return {'path': name, 'bytes': path.stat().st_size, 'sha256': digest(path)}


def block_ids(z, y, x, block, shape):
    return ((z // block) * shape[1] + y // block) * shape[2] + x // block


def pool_xy(plane, block):
    x = np.arange(0, plane.shape[1], block)
    y = np.arange(0, plane.shape[0], block)
    return np.add.reduceat(np.add.reduceat(plane, x, axis=1, dtype=np.uint32), y, axis=0, dtype=np.uint32)


def corner_plane(plane):
    corners = np.zeros((plane.shape[0] + 1, plane.shape[1] + 1), dtype=bool)
    corners[:-1, :-1] |= plane
    corners[:-1, 1:] |= plane
    corners[1:, :-1] |= plane
    corners[1:, 1:] |= plane
    return corners


def scan_mask(image, output, block, block_shape, slab, write_mask, verify_cells):
    """Count exact occupied cells, exposed square faces, and the corner union."""
    nz, ny, nx = image.shape
    row_bytes = (nx + 7) // 8
    remaining = np.empty((nz, ny, row_bytes), dtype='u1') if verify_cells else None
    occupied = np.zeros(block_shape, dtype=np.uint64)
    active = np.zeros_like(occupied)
    faces = np.zeros_like(occupied)
    slab_records = []
    previous = np.zeros((ny, nx), dtype=bool)
    previous_corner = corner_plane(previous)
    for first in range(0, nz, slab):
        stop = min(nz, first + slab)
        material = np.asarray(image[first:min(stop + 1, nz)]) > 0
        core = material[:stop - first]
        if write_mask or remaining is not None:
            bits = np.packbits(core, axis=-1, bitorder='little')
            if remaining is not None:
                remaining[first:stop] = bits
            if write_mask:
                record = write_binary(output, f'mask-z{first:04d}.bin.gz', bits)
                record.update(z_start=first, z_stop=stop)
                slab_records.append(record)
        for local, current in enumerate(core):
            z = first + local
            following = material[local + 1] if z + 1 < nz else np.zeros_like(current)
            exposed = (current & ~previous).astype('u1')
            exposed += current & ~following
            exposed[0, :] += current[0, :]
            exposed[-1, :] += current[-1, :]
            exposed[:, 0] += current[:, 0]
            exposed[:, -1] += current[:, -1]
            exposed[1:, :] += current[1:, :] & ~current[:-1, :]
            exposed[:-1, :] += current[:-1, :] & ~current[1:, :]
            exposed[:, 1:] += current[:, 1:] & ~current[:, :-1]
            exposed[:, :-1] += current[:, :-1] & ~current[:, 1:]
            solid = pool_xy(current, block)
            area = pool_xy(exposed, block)
            corners = corner_plane(current)
            active[z // block] += 3 * pool_xy(corners | previous_corner, block)
            occupied[z // block, :solid.shape[0], :solid.shape[1]] += solid
            faces[z // block, :area.shape[0], :area.shape[1]] += area
            previous_corner = corners
            previous = current
        if first % (slab * 24) == 0:
            print(f'mask scanned through native z={stop - 1}', flush=True)
    active[nz // block] += 3 * pool_xy(previous_corner, block)
    return occupied.ravel(), active.ravel(), 2 * faces.ravel(), remaining, {
        'encoding': 'gzip+packbits-lsb-x', 'dtype': 'uint8', 'row_bytes': row_bytes,
        'slab_depth': slab, 'slabs': slab_records,
    }


def boundary(group, label, output, block, block_shape, node_shape, slab, write_exact):
    coords = group[f'{label}_Coordinates']
    values = group[f'{label}_Values']
    if coords.ndim != 2 or coords.shape[1] != 4 or len(coords) != len(values):
        raise ValueError(f'Unexpected boundary dataset shape for {label}')
    count = np.zeros(np.prod(block_shape), dtype=np.uint64)
    components = np.zeros((3, len(count)), dtype=np.float64)
    slabs = []
    pending = []
    last_slab = -1
    previous = -1

    def flush():
        if pending:
            tag = 'fixed' if label == 'Fixed_Displacement' else 'loaded'
            tile = np.concatenate(pending)
            record = write_binary(output, f'{tag}-z{last_slab * slab:04d}.bin.gz', tile)
            record.update(z_start=last_slab * slab, z_stop=min((last_slab + 1) * slab, node_shape[0]), records=len(tile))
            slabs.append(record)
            pending.clear()

    for part in chunks(len(coords)):
        c = coords[part].astype(np.int64)
        v = values[part].reshape(-1)
        z, y, x, axis = c.T
        if ((c < 0).any() or (c >= (*node_shape, 3)).any()
                or not np.isfinite(v).all()):
            raise ValueError(f'Invalid boundary data for {label}')
        node = (z * node_shape[1] + y) * node_shape[2] + x
        key = node * 3 + axis
        if key[0] <= previous or np.any(key[1:] <= key[:-1]):
            raise ValueError(f'Boundary records are not unique and sorted for {label}')
        previous = int(key[-1])
        owner = block_ids(z, y, x, block, block_shape)
        count += np.bincount(owner, minlength=len(count)).astype(np.uint64)
        if label == 'Loaded_Nodes':
            for i in range(3):
                same = axis == i
                components[i] += np.bincount(owner[same], weights=v[same], minlength=len(count))
        if write_exact:
            tiles = z // slab
            breaks = np.r_[0, np.flatnonzero(tiles[1:] != tiles[:-1]) + 1, len(tiles)]
            for start, stop in zip(breaks[:-1], breaks[1:]):
                tile_index = int(tiles[start])
                if tile_index != last_slab:
                    flush()
                    last_slab = tile_index
                records = np.empty(stop - start, dtype=BC)
                for name, column in zip(BC.names, (*c[start:stop].T, v[start:stop])):
                    records[name] = column
                pending.append(records)
    flush()
    return count, components, slabs


def decompose(index, shape):
    z, yx = np.divmod(index, shape[1] * shape[2])
    y, x = np.divmod(yx, shape[2])
    return z, y, x


def tile(cells, basename, directory, path_kind, part, coords, files):
    info = write_binary(directory, f'{basename}-{part.start:09d}.bin.gz', cells)
    info.update(kind=path_kind, records=len(cells), index_start=part.start,
                min_zyx=[int(c.min()) for c in coords], max_zyx=[int(c.max()) for c in coords])
    files.append(info)


def solved_stress(hdf, directory, shape, node_shape, block, block_shape, unmatched, exact_fields):
    mesh = hdf['Mesh']
    solution = hdf['Solution']
    positions = mesh['Coordinates']
    elements = mesh['Elements']
    stress = solution['VonMises']
    displacement = solution['disp']
    pitch = float(hdf['Image_Data/Voxelsize'][()])
    if (positions.shape != (len(positions), 3) or elements.shape != (len(elements), 8)
            or stress.shape not in ((len(elements),), (len(elements), 1))
            or displacement.shape != positions.shape):
        raise ValueError('Unexpected HEX8 solver layout')
    if np.prod(node_shape, dtype=np.int64) > np.iinfo(np.uint32).max:
        raise ValueError('The node lattice exceeds the packed uint32 coordinate range')
    node_keys = np.empty(len(positions), dtype=np.uint32)
    fields = []
    for i, part in enumerate(chunks(len(positions))):
        position = positions[part][:, ::-1]
        rounded = np.rint(position / pitch).astype(np.int64)
        if not np.allclose(position, rounded * pitch, atol=6e-6, rtol=0):
            raise ValueError('A solver node is not on the native CT lattice')
        node_keys[part] = np.ravel_multi_index(rounded.T, node_shape)
        if exact_fields:
            records = np.empty(len(rounded), dtype=SZ)
            records['node_zyx_flat'] = node_keys[part]
            records['displacement_mm_xyz'] = displacement[part]
            if not np.isfinite(records['displacement_mm_xyz']).all():
                raise ValueError('Nonfinite stored displacement')
            tile(records, 'nodes', directory, 'node_displacement', part, rounded.T, fields)
        if i % 128 == 0:
            print(f'node coordinates indexed through {part.stop}', flush=True)
    bins = np.prod(block_shape)
    counts = np.zeros(bins, dtype=np.uint64)
    sums = np.zeros(bins, dtype=np.float64)
    peaks = np.zeros(bins, dtype=np.float64)
    # Each occupied bit must toggle an odd number of times, every empty bit an
    # even number. The separately checked element count then proves a bijection.
    masks = (1 << np.arange(8)).astype(np.uint8)
    row_bytes = unmatched.shape[-1]
    for i, part in enumerate(chunks(len(elements))):
        conn = elements[part]
        if conn.min() < 0 or conn.max() >= len(node_keys):
            raise ValueError('A HEX8 record references an invalid node')
        lower = node_keys[conn].min(axis=1).astype(np.int64)
        z, y, x = decompose(lower, node_shape)
        if np.any(z >= shape[0]) or np.any(y >= shape[1]) or np.any(x >= shape[2]):
            raise ValueError('A solver element has no valid lower native cell corner')
        byte = (z * shape[1] + y) * row_bytes + x // 8
        np.bitwise_xor.at(unmatched.ravel(), byte, masks[x % 8])
        owners = block_ids(z, y, x, block, block_shape)
        values = stress[part].ravel()
        if not np.isfinite(values).all() or (values < 0).any():
            raise ValueError('Nonfinite or negative solver von Mises stress')
        counts += np.bincount(owners, minlength=bins).astype(np.uint64)
        sums += np.bincount(owners, weights=values, minlength=bins)
        np.maximum.at(peaks, owners, values)
        if exact_fields:
            records = np.empty(len(lower), dtype=SC)
            records['cell_zyx_flat'] = (z * shape[1] + y) * shape[2] + x
            records['von_mises_MPa'] = values
            tile(records, 'cells', directory, 'element_von_mises', part, (z, y, x), fields)
        if i % 128 == 0:
            print(f'solver stress indexed through element {part.stop}', flush=True)
    if unmatched.any():
        raise ValueError('Solver cells fail an exact site-by-site match to the registered occupancy mask')
    return counts, sums, peaks, fields


def export(args):
    summary = json.loads(args.summary.read_text())
    if summary['status'] != SUMMARY_STATUS:
        raise ValueError('Use the checked native whole-tooth result summary')
    job = None if args.fixture else 27659146
    stress_available = not args.geometry_only
    with h5py.File(args.solved, 'r') as hdf:
        group = hdf['Image_Data']
        image = group['Image']
        pitch = float(group['Voxelsize'][()])
        shape = tuple(image.shape)
        block_shape = tuple(n // args.block_width + 1 for n in shape)
        node_shape = tuple(n + 1 for n in shape)
        if not args.fixture and (shape != FULL_GRID_ZYX or not np.isclose(pitch, 0.018, rtol=0, atol=1e-9)):
            raise ValueError('The solve does not use the complete registered 18 µm grid')
        args.output.mkdir(parents=True, exist_ok=False)
        cell_count, dofs, faces, unmatched, mask = scan_mask(
            image, args.output, args.block_width, block_shape, args.slab_depth, not args.no_mask, stress_available)
        fixed, _, fixed_slabs = boundary(group, 'Fixed_Displacement', args.output, args.block_width,
                                         block_shape, node_shape, args.slab_depth, not args.no_boundaries)
        loaded, load, loaded_slabs = boundary(group, 'Loaded_Nodes', args.output, args.block_width,
                                              block_shape, node_shape, args.slab_depth, not args.no_boundaries)
        if np.any(fixed + loaded > dofs):
            raise ValueError('Boundary counts exceed active nodal components')
        totals = (int(cell_count.sum()), int(dofs.sum()) // 3, int(dofs.sum()),
                  int((dofs - fixed).sum()), int(loaded.sum()))
        if totals[:4] != tuple(summary[key] for key in ('elements', 'nodes', 'total_dofs', 'free_dofs')):
            raise ValueError('Native cell and nodal geometry disagree with the verified solution')
        if not args.fixture and totals != FULL_COUNTS:
            raise ValueError('Dataset is not the complete Torch whole-tooth solve')
        if not np.allclose(load.sum(axis=1), summary['applied_resultant_N'], atol=1e-6, rtol=1e-6):
            raise ValueError('Boundary loads disagree with the accepted force summary')
        sums = peaks = None
        fields = []
        if stress_available:
            if (len(hdf['Mesh/Coordinates']) != totals[1] or len(hdf['Mesh/Elements']) != totals[0]):
                raise ValueError('Stored fields disagree with the verified geometry counts')
            field_count, sums, peaks, fields = solved_stress(hdf, args.output, shape, node_shape,
                                                            args.block_width, block_shape, unmatched, args.exact_fields)
            if not np.array_equal(field_count, cell_count):
                raise ValueError('Solver stress coverage differs from the occupied-cell block counts')
            if 'max_reported_stress_MPa' in summary and not np.isclose(peaks.max(), summary['max_reported_stress_MPa']):
                raise ValueError('Maximum solver stress disagrees with the accepted summary')
    rows = []
    for i, (z, y, x) in enumerate(itertools.product(*(range(n) for n in block_shape))):
        if dofs[i] or cell_count[i]:
            occupied = int(cell_count[i])
            rows.append([x, y, z, occupied, None if sums is None or not occupied else float(sums[i] / occupied),
                         int(fixed[i]), int(loaded[i]), int(dofs[i]),
                         None if peaks is None or not occupied else float(peaks[i]), int(faces[i]),
                         *load[:, i].tolist()])
    counts = dict(zip(('occupied_voxels', 'nodes', 'active_dofs', 'free_dofs', 'loaded_dofs'), totals))
    counts.update(constrained_dofs=int(fixed.sum()), visual_tetrahedra=6 * totals[0], voxel_boundary_triangles=int(faces.sum()))
    common = {'schema': 'native-megalodon-3d.v1', 'cell_shape_zyx': list(shape), 'pitch_mm': pitch,
              'origin_xyz_mm': [0, 0, 0], 'reference_job': job, 'counts': counts,
              'block_width_voxels': args.block_width, 'block_shape_zyx': list(block_shape),
              'stress_available': stress_available,
              'stress_measure': 'Per-element von Mises in MPa from the accepted ParOSol HEX8 solution',
              'block_support': 'Parent cube is assigned by lower corner; each active nodal position and each BC component is assigned once.',
              'tetrahedra': 'Six Freudenthal tetrahedra per material voxel for display only.',
              'voxel_boundary': 'Exposed native voxel square faces split into two triangles; distinct from the original iso-surface mesh.'}
    overview = write_json(args.output, 'overview.json', {**common, 'columns': COLUMNS, 'blocks': rows})
    download = {'path': overview.name, 'bytes': overview.stat().st_size, 'sha256': digest(overview)}
    manifest = {**common, 'overview': download, 'mask': mask,
                'boundary': {'encoding': 'gzip+zyx-component-uint16le-value-float32le', 'record_bytes': BC.itemsize,
                             'fixed_units': 'mm', 'loaded_units': 'N', 'component_order': 'xyz',
                             'fixed': fixed_slabs, 'loaded': loaded_slabs},
                'exact_fields': {'encoding': 'gzip+packed-records-le', 'node_displacement': SZ.itemsize,
                                 'element_von_mises': SC.itemsize, 'tiles': fields}}
    write_json(args.output, 'manifest.json', manifest)
    print(json.dumps({'overview': str(overview), 'blocks': len(rows), 'counts': counts, 'sha256': download['sha256']}), flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('solved', type=Path, help='Accepted whole-production/solved.h5; geometry-only also accepts whole-native.h5')
    cli.add_argument('summary', type=Path, help='Accepted whole-production/result.json')
    cli.add_argument('output', type=Path, help='New output directory')
    cli.add_argument('--block-width', type=int, default=32)
    cli.add_argument('--slab-depth', type=int, default=16)
    cli.add_argument('--geometry-only', action='store_true', help='Export geometric and BC views without reading solver fields')
    cli.add_argument('--no-mask', action='store_true', help='Use the independently checked native mask tiles')
    cli.add_argument('--no-boundaries', action='store_true', help='Omit exact BC records while keeping complete overview counts')
    cli.add_argument('--exact-fields', action='store_true', help='Write all original stress and nodal displacement values to optional Torch tiles')
    cli.add_argument('--fixture', action='store_true', help='Permit small synthetic data with checked dimensions')
    args = cli.parse_args()
    if args.block_width < 1 or args.slab_depth < 1 or (args.exact_fields and args.geometry_only):
        cli.error('Use positive sizes and request exact field tiles only for a solved export')
    export(args)


if __name__ == '__main__':
    main()
