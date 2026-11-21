using NetTopologySuite.Algorithm;
using NetTopologySuite.Geometries;

namespace WeatherPalantir.Logic.Helpers
{
    /// <summary>
    /// A régióhatárok (NetTopologySuite geometria) átalakítása GeoJSON MultiPolygon koordinátákká.
    /// A geography a koordinátákat „hosszúság, szélesség” (X, Y) sorrendben adja, ami megegyezik a GeoJSON sorrendjével.
    /// <para>
    /// A SQL Server geography a külső gyűrűket az óramutatóval ellentétesen tárolja („bal kéz szabály”),
    /// a D3.js gömbi geometriája viszont az óramutató járásával megegyező külső gyűrűt (és ellentétes lyukakat) vár,
    /// ezért a gyűrűk iránya ehhez igazodik.
    /// </para>
    /// </summary>
    public static class GeoJsonConverter
    {
        /// <summary>A geometria poligonjai GeoJSON MultiPolygon koordinátaként: [poligon][gyűrű][pont][x,y].</summary>
        public static List<List<List<double[]>>> ToMultiPolygon(Geometry geometry)
        {
            var polygons = new List<List<List<double[]>>>();
            Collect(geometry, polygons);
            return polygons;
        }

        private static void Collect(Geometry geometry, List<List<List<double[]>>> polygons)
        {
            if (geometry.IsEmpty) return;

            if (geometry is Polygon polygon)
            {
                polygons.Add(ReadPolygon(polygon));
            }
            else if (geometry is GeometryCollection collection) // a MultiPolygon is ilyen
            {
                foreach (var part in collection.Geometries)
                {
                    Collect(part, polygons);
                }
            }
            // Pont / vonal elemeket (pl. egyszerűsítés melléktermékei) a térkép szempontjából figyelmen kívül hagyunk.
        }

        private static List<List<double[]>> ReadPolygon(Polygon polygon)
        {
            var rings = new List<List<double[]>> { ReadRing(polygon.ExteriorRing, clockwise: true) };
            foreach (var hole in polygon.InteriorRings)
            {
                rings.Add(ReadRing(hole, clockwise: false));
            }
            return rings;
        }

        /// <summary>
        /// A gyűrű pontjai a kért körüljárási iránnyal. Az irányt nem elég egyszerűen megfordítani, mert az
        /// egyszerűsítés (érvénytelen eredmény javításakor) már normalizált irányú gyűrűket is visszaadhat.
        /// </summary>
        private static List<double[]> ReadRing(LineString ring, bool clockwise)
        {
            var points = ring.Coordinates
                .Select(c => new[] { Math.Round(c.X, 5), Math.Round(c.Y, 5) })
                .ToList();
            var isCounterClockwise = Orientation.IsCCW(ring.CoordinateSequence);
            if (isCounterClockwise == clockwise)
            {
                points.Reverse();
            }
            return points;
        }
    }
}
