using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using WeatherPalantir.Data;
using WeatherPalantir.Logic;

namespace WeatherPalantir.Endpoint
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            builder.Services.AddControllers().AddJsonOptions(o =>
            {
                o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
            });
            builder.Services.AddOpenApi();
            builder.Services.AddProblemDetails();
            builder.Services.AddMemoryCache();

            // Adatelérési réteg: a meglévő adattárház leképezése (a sémát az ETL kezeli, ezért nincs migráció).
            builder.Services.AddDbContext<WeatherContext>(opt =>
            {
                opt
                .UseSqlServer(builder.Configuration.GetConnectionString("Weather") ?? throw new Exception("Weather connection string not found in appsettings.json"),
                    sql => sql.UseNetTopologySuite())
                // Az alkalmazás szinte csak olvas, ezért a változáskövetés alapból ki van kapcsolva.
                .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking);
            });
            builder.Services.AddTransient(typeof(Repository<>));
            builder.Services.AddTransient<WeatherRepository>();

            // Üzleti logika
            builder.Services.AddTransient<DimensionLogic>();
            builder.Services.AddTransient<RegionGeoJsonLogic>();
            builder.Services.AddTransient<NewLocationLogic>();
            builder.Services.AddTransient<ErrorLogLogic>();
            builder.Services.AddTransient<WeatherLogic>();
            builder.Services.AddHttpClient<GeocodingLogic>(client =>
            {
                client.BaseAddress = new Uri(builder.Configuration["OpenMeteo:GeocodingBaseUrl"] ?? "https://geocoding-api.open-meteo.com/");
                client.Timeout = TimeSpan.FromSeconds(10);
            });

            // A Vite fejlesztői szerver (React) külön porton fut.
            builder.Services.AddCors(o => o.AddPolicy("frontend", p => p
                .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:5173"])
                .AllowAnyHeader()
                .AllowAnyMethod()));

            var app = builder.Build();

            app.UseExceptionHandler();
            app.UseStatusCodePages();

            if (app.Environment.IsDevelopment())
            {
                app.MapOpenApi();
            }

            app.UseCors("frontend");

            // A lebuildelt React alkalmazás (npm run build → wwwroot) kiszolgálása.
            app.UseDefaultFiles();
            app.UseStaticFiles();

            app.MapControllers();
            app.MapFallbackToFile("index.html");

            app.Run();
        }
    }
}
