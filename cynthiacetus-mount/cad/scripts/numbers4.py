"""Numbers for the v4 paper, README and release notes (paper4/v4_numbers.json), from the v4 results."""
import json, pickle, os, numpy as np
SP = './work/'
M = SP + 'mount2/'
N = json.load(open(SP + 'paper3/v3_numbers.json'))                 # joint, jaw and atlas numbers that v4 does not change
f = lambda x, d=2: ('%.' + str(d) + 'f') % x
rng = lambda a, d=1: f(min(a), d) if abs(min(a) - max(a)) < 10 ** -d else f(min(a), d) + '--' + f(max(a), d)
# hyoid
HY = json.load(open(M + 'hyoid_jaw.json')); HW = {}
if os.path.exists(M + 'hyoid_walls.log'):
    import ast
    for l in open(M + 'hyoid_walls.log'):
        if ':' in l and '{' in l: k, v = l.split(' {', 1); HW[k] = ast.literal_eval('{' + v)
struts = [d for d in HY['dowels'] if d['name'].startswith('strut')]
N['hystrut'] = rng([d['visible'] for d in struts], 1)
N['hytrim'] = f(HY['tip_L']['shortened_mm'], 1) + ' and ' + f(HY['tip_R']['shortened_mm'], 1)
N['hyclr'] = f(min(list(HY['clear_sweep'].values()) + [d['clear_sweep'] for d in HY['dowels'] if 'clear_sweep' in d]))
hw = [v['p10'] for v in HW.values() if v.get('p10') is not None and v.get('enclosed_steps', 0) >= 5]
N['hywall'] = f(min(hw)) if hw else 'n/a'
hm = [v['p50'] for v in HW.values() if v.get('p50') is not None and v.get('enclosed_steps', 0) >= 5]; N['hywall_med'] = f(float(np.median(hm))) if hm else 'n/a'
N['hy_open'] = sum(1 for v in HW.values() if v.get('enclosed_steps', 0) < 5)
# cusps
CU = json.load(open(M + 'cusps.json')); N['cuspclr'] = f(min(CU[s]['min_clear_to_mandible'] for s in 'LR'), 1)
# ribs
RP = json.load(open(M + 'ribpin/report.json')); RW = json.load(open(M + 'ribpin/walls.json')) if os.path.exists(M + 'ribpin/walls.json') else {}
ok = {t: r for t, r in RP.items() if 'axis' in r}; bad = {t: r for t, r in RP.items() if 'axis' not in r}
N['ribpins'] = len(ok); N['pinlen'] = rng([r['pin_length'] for r in ok.values()], 1); N['pingap'] = rng([r['visible_gap'] for r in ok.values()], 1)
N['ribslide'] = f(min(r['slide_clear'] for r in ok.values()))
wl = [min(x for x in (w.get('rib', {}).get('p10'), w.get('vertebra', {}).get('p10')) if x is not None) for t, w in RW.items() if t in ok and (w.get('rib', {}).get('p10') is not None or w.get('vertebra', {}).get('p10') is not None)]
N['ribwall'] = f(min(wl)) if wl else 'n/a'; N['ribwall_med'] = f(float(np.median(wl))) if wl else 'n/a'; N['ribwall_p10'] = f(float(np.percentile(wl, 10))) if wl else 'n/a'
if bad:
    names = ', '.join(sorted(bad)); N['rib1'] = r'%s has no pin axis along which it could slide on without grazing neighbouring bone by about 0.1\mm, so it is glued on its facets as before.' % names.replace('R01L', 'Left rib 1').replace('R01R', 'Right rib 1')
    N['rib1_readme'] = '%s: no pin axis the rib can slide onto; glue it on its facets as before.' % names
    N['rib1_readme_zh'] = '%s：找不到能让肋骨滑上的销轴，照旧直接粘在关节面上。' % names
else:
    N['rib1'] = ''; N['rib1_readme'] = 'All 40 ribs, rib 1 included, sit on pins.'; N['rib1_readme_zh'] = '全部 40 根肋（包括第 1 肋）都用藏销。'
# thickness (smooth pass)
TH = {}
for tg in ('single', 'x', 'thor', 'rest', 'skull', 'fix', 'joints'):                 # later runs override earlier ones
    fn = M + 'thick2/report_%s.json' % tg
    if os.path.exists(fn): TH.update({k: v for k, v in json.load(open(fn)).items() if 'error' not in v})
N['nthick'] = sum(1 for r in TH.values() if r.get('changed'))
N['addvol'] = f(sum(r['vol'][1] - r['vol'][0] for r in TH.values() if r.get('changed') and 'vol' in r) / 1000, 2)
below = [r['after']['below'] for r in TH.values() if r.get('changed') and 'after' in r]
N['thin_after_p95'] = f(100 * float(np.percentile(below, 95)), 1) if below else 'n/a'
fe = [r['fe'] for r in TH.values() if 'fe' in r]
N['sig'] = f(max(x.get('sigma_max_MPa', 0) for x in fe), 1) if fe else N.get('sig')
# labels
LB = json.load(open(M + 'labels.json')) if os.path.exists(M + 'labels.json') else {}
N['nlab'] = sum(1 for r in LB.values() if r.get('placed')); N['nlab_all'] = len(LB)
# joints on the final meshes
if os.path.exists(M + 'joints_v4_check.json'):
    JV = json.load(open(M + 'joints_v4_check.json')); J3 = json.load(open(M + 'hjseg/joints.json'))
    MC = json.load(open(M + 'joint_meshclear.json')) if os.path.exists(M + 'joint_meshclear.json') else {}
    pcs = {k: (MC[k]['printed'] if k in MC else x['printed_clear']) for k, x in JV.items()}
    N['pc'] = f(min(pcs.values())); N['ps'] = rng([y for x in JV.values() for y in x['pad_squeeze'] if y == y], 2)
    # bending clearance of the cores as in v3: leave out joints whose worst angle lies beyond the range the bones allow
    def bc_ok(k, x):
        w = x.get('bend_worst_at'); lim = min(x.get('rom_pos', 9), x.get('rom_neg', 9))
        return not (w and abs(w[3]) > lim and x['bend_core_clear'] < 0) and not (k in MC)
    N['bc'] = f(min(x['bend_core_clear'] for k, x in JV.items() if bc_ok(k, x)))
    N['joints_same_as_v3'] = sum(1 for k, x in JV.items() if abs(x['printed_clear'] - J3[k]['printed_clear']) < 1e-6 and abs(x['rom_pos'] - J3[k]['rom_pos']) < 1e-6 and abs(x['rom_neg'] - J3[k]['rom_neg']) < 1e-6)
    N['mesh_checked'] = ', '.join(sorted(MC[k]['id'] for k in MC))
    pos = [x['rom_pos'] for x in JV.values()]; neg = [x['rom_neg'] for x in JV.values()]; N['full4'] = sum(1 for p_, n_ in zip(pos, neg) if p_ >= 9 and n_ >= 9)
# relief cuts
if os.path.exists(M + 'relief.json'):
    RL = json.load(open(M + 'relief.json'))
    fin = lambda r: r.get('final_clear') if r.get('final_clear') is not None else r.get('after')
    done_ = [r for k, r in RL.items() if not k.endswith('|fallback') and r.get('relieved') and (fin(r) or -1) >= 0.03 and r['part'] != 'B066']
    done_ += [x for k, r in RL.items() if k.endswith('|fallback') for x in r['fallback_done'] if x.get('relieved') and x.get('after', -1) >= 0.03]
    N['nrelief'] = len(done_); N['relief_vol'] = f(max(r['removed_mm3'] for r in done_), 1) if done_ else '0'
    N['relief_after'] = f(min(fin(r) if 'final_clear' in r else r['after'] for r in done_))
    # contacts still overlapping after all relief rounds and the neighbour-side fallback
    from blocks import label
    unres = []
    for k, r in RL.items():
        if k.endswith('|fallback'): continue
        if not r.get('fallback'): continue
        fb = RL.get(k + '|fallback', {}).get('fallback_done', [])
        fbc = [x.get('after') if x.get('relieved') else x.get('min_clear') for x in fb]
        fbc = [c for c in fbc if c is not None]
        if fbc and min(fbc) >= 0.03: continue
        worst = r.get('final_clear') if r.get('final_clear') is not None else r.get('min_clear')
        if fbc: worst = max(worst if worst is not None else -9, min(fbc))
        unres.append((r['part'], ','.join(r.get('obstacles', [])), worst))
    N['unresolved_n'] = len(unres)
    N['unresolved_max'] = f(-min(u[2] for u in unres if u[2] is not None)) if unres else '0'
    N['unresolved_list'] = '; '.join('%s (%s) vs %s: %.2f mm' % (a, label(a), o, -w) for a, o, w in sorted(unres, key=lambda u: u[2] if u[2] is not None else 0) if w is not None)
    N['relief_fail'] = ', '.join(sorted(r['part'] for r in RL.values() if r.get('error')))
# joints checked with the exact inside test (joints_exact.py) override the voxel numbers
if os.path.exists(M + 'joints_exact.json'):
    JE = json.load(open(M + 'joints_exact.json'))
    N['pc'] = f(min(x['printed_clear'] for x in JE.values())); N['ps'] = rng([y for x in JE.values() for y in x['pad_squeeze'] if y == y], 2)
    def bc_ok2(x):
        w = x.get('bend_worst_at'); lim = min(x.get('rom_pos', 9), x.get('rom_neg', 9))
        return not (w and abs(w[3]) > lim and x['bend_core_clear'] < 0)
    N['bc'] = f(min(x['bend_core_clear'] for x in JE.values() if bc_ok2(x)))
    N['full4'] = sum(1 for x in JE.values() if x['rom_pos'] >= 9 and x['rom_neg'] >= 9); N['njoints_exact'] = len(JE)
    N['rom_short'] = ', '.join('%s %s/%s' % (x['id'], ('%g' % x['rom_neg']), ('%g' % x['rom_pos'])) for x in sorted(JE.values(), key=lambda x: x['id']) if x['rom_pos'] < 9 or x['rom_neg'] < 9)
# self-overlap repair (untangle.py, pocket_where.py)
import glob
U = {}
for fn in sorted(glob.glob(M + 'untangle_*of2.json')) + ([M + 'untangle.json'] if os.path.exists(M + 'untangle.json') else []): U.update(json.load(open(fn)))
FZ = json.load(open(M + 'fold_zones.json')) if os.path.exists(M + 'fold_zones.json') else {}
if U:
    sv = [r for r in U.values() if r.get('saved')]
    N['nfold'] = sum(1 for r in FZ.values() if r.get('pocket', 0) > 0) or len(U); N['nuntangle'] = len(sv)
    N['ut_p99'] = f(max(r['p99_move'] for r in sv), 1); N['ut_max'] = f(max(r['max_move'] for r in sv), 1)
    N['ut_dvol'] = f(max(abs(r['dvol']) for r in sv), 1)
PW = json.load(open(M + 'pocket_where_final.json')) if os.path.exists(M + 'pocket_where_final.json') else (json.load(open(M + 'pocket_where.json')) if os.path.exists(M + 'pocket_where.json') else {})
if PW: N['pocket_reach'] = f(max([r.get('reach_mm', 0) for r in PW.values()] + [0]), 2)
# contacts, exact (contacts_exact.py after pressing)
CF = M + 'contacts_final.json'
if os.path.exists(CF):
    CE = json.load(open(CF)); CS = json.load(open(M + 'contacts_scan.json')) if os.path.exists(M + 'contacts_scan.json') else {}
    okc = lambda r: r['clear'] >= (0.03 if r.get('sliding') else 0.0)
    sl = [r['clear'] for r in CE.values() if r.get('sliding') and okc(r)]; gl = [r['clear'] for r in CE.values() if not r.get('sliding') and okc(r)]
    N['contacts_n'] = len(CE); N['contacts_ok'] = sum(1 for r in CE.values() if okc(r)); N['slide_min'] = f(min(sl)); N['glue_min'] = '%.3f' % min(gl)
    N['scan_overlap_n'] = sum(1 for r in CS.values() if r.get('clear', 9) < 0)
    from blocks import label
    unres = [(r['part'], ','.join(r['obstacles']), r['clear']) for r in CE.values() if r['clear'] < (0.03 if r.get('sliding') else 0.0)]
    N['unresolved_n'] = len(unres); N['unresolved_max'] = f(-min(u[2] for u in unres)) if unres else '0'
    N['unresolved_list'] = '; '.join('%s (%s) vs %s: %.2f mm' % (a, label(a), o, -w) for a, o, w in sorted(unres, key=lambda u: u[2]))
    N['unres_md'] = '' if not unres else '* %d contacts still overlap (up to %s mm); file these contact faces lightly before assembly: %s.\n' % (len(unres), N['unresolved_max'], N['unresolved_list'])
    N['unres_sentence'] = '' if not unres else r'; %d still overlap by $\le$%s\mm and need light filing (listed in the print README)' % (len(unres), N['unresolved_max'])
    N['contacts_all'] = 'all %d' % len(CE) if not unres else '%d of the %d' % (N['contacts_ok'], len(CE))
    from blocks import ribno as _ribno
    rs = [r['clear'] for r in CE.values() if r.get('sliding') and r['part'] in _ribno]
    if rs: N['ribslide'] = f(min(rs))
    PR = json.load(open(M + 'press_relief.json')) if os.path.exists(M + 'press_relief.json') else {}
    N['npressed'] = sum(1 for r in PR.values() if r.get('saved')); N['nhalf'] = sum(1 for r in PR.values() if r.get('mode') == 'half')
    CT = json.load(open(M + 'collar_trim.json')) if os.path.exists(M + 'collar_trim.json') else {}
    N['ncollar'] = sum(1 for r in CT.values() if r.get('after', -1) >= 0.03)
# bodies and print files
if os.path.exists(M + 'body_check.json'):
    BC = json.load(open(M + 'body_check.json')); N['nbodies'] = len(BC)
    N['bodies_bad'] = sum(1 for r in BC.values() if not r['closed_oriented'] or r['vol'] <= 0 or r['neg_faces'])
if os.path.exists(M + 'stl_check.json'):
    SC = json.load(open(M + 'stl_check.json')); N['stl_neg_share'] = '%.2f' % (100 * max(r['neg_share'] for r in SC.values()))
# full-precision CAD (export_cad4 log)
if os.path.exists(M + 'cad/Cynthiacetus_v4_assembly.3mf') and os.path.exists(M + 'cad_check.json'):
    _cc = json.load(open(M + 'cad_check.json')); N['cad_tris'] = '{:,}'.format(_cc.get('3mf', {}).get('triangles', 0))
# CAD read-back
if os.path.exists(M + 'cad_check.json'):
    CK = json.load(open(M + 'cad_check.json'))
    N['glbdev'] = '%.1e' % max(CK['glb']['jaw_anim']['max_dev_mm'], CK['glb']['spine_anim']['tail_tip_max_dev_mm'])
json.dump(N, open(SP + 'paper4/v4_numbers.json', 'w'), indent=0, ensure_ascii=False)
print(json.dumps(N, ensure_ascii=False, indent=0))
