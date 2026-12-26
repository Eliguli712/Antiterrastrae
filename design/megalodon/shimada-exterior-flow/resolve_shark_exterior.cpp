// Split intersecting triangles and extract the positively wound solid boundary.
// Coordinates use the pinned model's source frame until Python exports the case.
#include <CGAL/AABB_traits_3.h>
#include <CGAL/AABB_tree.h>
#include <CGAL/AABB_triangle_primitive_3.h>
#include <CGAL/Exact_predicates_inexact_constructions_kernel.h>
#include <CGAL/Polygon_mesh_processing/autorefinement.h>

#include <algorithm>
#include <array>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <iterator>
#include <set>
#include <vector>

using Kernel = CGAL::Exact_predicates_inexact_constructions_kernel;
using Point = Kernel::Point_3;
using Face = std::array<std::size_t, 3>;
using Vector = Kernel::Vector_3;
using Triangle = Kernel::Triangle_3;
using TriangleIterator = std::vector<Triangle>::const_iterator;
using Primitive = CGAL::AABB_triangle_primitive_3<Kernel, TriangleIterator>;
using Tree = CGAL::AABB_tree<CGAL::AABB_traits_3<Kernel, Primitive>>;

int winding(const Tree& tree, const Point& point, const Vector& direction) {
    std::vector<TriangleIterator> hits;
    tree.all_intersected_primitives(Kernel::Ray_3(point, direction), std::back_inserter(hits));
    int count = 0;
    for (const auto hit : hits) {
        const auto triangle = *hit;
        auto normal = CGAL::cross_product(triangle[1] - triangle[0], triangle[2] - triangle[0]);
        double projection = normal * direction;
        count += (projection > 0) - (projection < 0);
    }
    return count;
}

int main(int argc, char** argv) {
    if (argc != 3) return 1;
    std::ifstream in(argv[1]);
    std::string format;
    std::size_t vertex_count, face_count, edge_count;
    if (!(in >> format >> vertex_count >> face_count >> edge_count) || format != "OFF") return 2;

    std::vector<Point> points(vertex_count);
    std::vector<Face> faces(face_count);
    for (auto& p : points) if (!(in >> p)) return 2;
    for (auto& face : faces) {
        int n;
        if (!(in >> n >> face[0] >> face[1] >> face[2]) || n != 3) return 2;
    }

    // Rounded coordinates are subsequently checked by a second intersection
    // detector. The visitor-free mode retains positions away from intersections.
    if (!CGAL::Polygon_mesh_processing::autorefine_triangle_soup(
            points, faces,
            CGAL::parameters::apply_iterative_snap_rounding(true).snap_grid_size(44))) {
        std::cerr << "CGAL did not resolve all intersections\n";
        return 3;
    }
    std::cerr << "refined vertices=" << points.size() << " faces=" << faces.size() << '\n';
    std::vector<Triangle> triangles;
    triangles.reserve(faces.size());
    for (const auto& f : faces) triangles.emplace_back(points[f[0]], points[f[1]], points[f[2]]);
    const Tree tree(triangles.cbegin(), triangles.cend());
    const std::array<Vector, 3> rays = {Vector(1, 0.381966, 0.618034),
                                       Vector(-0.382, 1, 0.234567),
                                       Vector(0.618, -0.414, 1)};
    std::vector<Face> exterior;
    std::set<Face> unique;
    for (const auto& face : faces) {
        const Point &a = points[face[0]], &b = points[face[1]], &c = points[face[2]];
        const Vector normal = CGAL::cross_product(b - a, c - a);
        double norm = std::sqrt(normal.squared_length());
        if (norm < 1e-24) continue;
        const auto longest = std::sqrt(std::max({(b-a).squared_length(), (c-b).squared_length(), (a-c).squared_length()}));
        const Point centre = CGAL::centroid(a, b, c);
        const Vector offset = (std::min(1e-8, std::max(2e-13, norm / longest * 1e-3)) / norm) * normal;
        int above = 0, below = 0;
        for (const auto& ray : rays) {
            above += winding(tree, centre + offset, ray) > 0;
            below += winding(tree, centre - offset, ray) > 0;
        }
        if ((below > 1) == (above > 1)) continue;
        auto key = face;
        std::sort(key.begin(), key.end());
        if (!unique.insert(key).second) continue;
        exterior.push_back(above > 1 ? Face{face[0], face[2], face[1]} : face);
    }
    std::ofstream out(argv[2]);
    out << std::setprecision(17) << "OFF\n" << points.size() << ' ' << exterior.size() << " 0\n";
    for (const Point& p : points) out << p << '\n';
    for (const auto& f : exterior) out << "3 " << f[0] << ' ' << f[1] << ' ' << f[2] << '\n';
    std::cerr << "exterior faces=" << exterior.size() << '\n';
    return !out;
}
