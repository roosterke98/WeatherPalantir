using Microsoft.EntityFrameworkCore;
using WeatherPalantir.Entities.Entity;

namespace WeatherPalantir.Data
{
    /// <summary>
    /// Az adattárház (Weather adatbázis) táblái. A sémát az ETL (SSIS) hozza létre és tölti,
    /// ezért itt nincs <c>EnsureCreated()</c> és migráció: a context csak leképezi a meglévő táblákat (database first).
    /// </summary>
    public class WeatherContext : DbContext
    {
        public DbSet<FactWeather> Facts { get; set; }
        public DbSet<DimTime> Times { get; set; }
        public DbSet<DimLocation> Locations { get; set; }
        public DbSet<DimRegion> Regions { get; set; }
        public DbSet<DimWeatherCondition> WeatherConditions { get; set; }
        public DbSet<CountryDictionary> Countries { get; set; }
        public DbSet<NewLocation> NewLocations { get; set; }
        public DbSet<ErrorLog> ErrorLogs { get; set; }

        public WeatherContext(DbContextOptions<WeatherContext> opt) : base(opt)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            // A char / varchar oszlopok nem unicode-osak: így a szűrési paraméter típusa is egyezik az oszlopéval.
            modelBuilder.Entity<DimRegion>().Property(r => r.CountryCode).IsUnicode(false).IsFixedLength();
            modelBuilder.Entity<DimRegion>().Property(r => r.Boundary).HasColumnType("geography");
            modelBuilder.Entity<CountryDictionary>().Property(c => c.Alpha2Code).IsUnicode(false).IsFixedLength();
            modelBuilder.Entity<CountryDictionary>().Property(c => c.Alpha3Code).IsUnicode(false).IsFixedLength();
            modelBuilder.Entity<DimTime>().Property(t => t.TimeKey).IsUnicode(false);
            modelBuilder.Entity<FactWeather>().Property(f => f.TimeKey).IsUnicode(false);

            modelBuilder.Entity<DimLocation>()
                .HasOne(l => l.Region)
                .WithMany(r => r.Locations)
                .HasForeignKey(l => l.RegionKey);

            modelBuilder.Entity<FactWeather>()
                .HasOne(f => f.Time)
                .WithMany()
                .HasForeignKey(f => f.TimeKey);

            modelBuilder.Entity<FactWeather>()
                .HasOne(f => f.Location)
                .WithMany()
                .HasForeignKey(f => f.LocationKey);

            modelBuilder.Entity<FactWeather>()
                .HasOne(f => f.WeatherCondition)
                .WithMany()
                .HasForeignKey(f => f.WeatherConditionKey);

            // Az állapotot és a felvétel idejét az adatbázis alapértéke tölti ki ('Pending', GETDATE()).
            modelBuilder.Entity<NewLocation>().Property(n => n.RequestDate).HasDefaultValueSql("GETDATE()");
            modelBuilder.Entity<ErrorLog>().Property(e => e.ExecutionDate).HasDefaultValueSql("GETDATE()");

            base.OnModelCreating(modelBuilder);
        }
    }
}
