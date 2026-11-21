using Microsoft.EntityFrameworkCore;
using WeatherPalantir.Data;
using WeatherPalantir.Entities.Dto.NewLocation;
using WeatherPalantir.Entities.Entity;

namespace WeatherPalantir.Logic
{
    /// <summary>
    /// Új helyszínek felvétele: a kiválasztott helyszínek a meta.NewLocation sorba kerülnek,
    /// ahonnan az ETL folyamat tölti be őket az adattárházba.
    /// </summary>
    public class NewLocationLogic
    {
        /// <summary>Két koordináta azonosnak tekintendő, ha ~100 m-en belül vannak.</summary>
        private const double SameLocationTolerance = 0.001;

        Repository<NewLocation> repository;
        Repository<DimLocation> locationRepository;

        public NewLocationLogic(Repository<NewLocation> repository, Repository<DimLocation> locationRepository)
        {
            this.repository = repository;
            this.locationRepository = locationRepository;
        }

        public async Task<List<NewLocationViewDto>> ReadAsync(CancellationToken ct)
        {
            return await repository.GetAll()
                .OrderByDescending(n => n.RequestDate)
                .ThenByDescending(n => n.QueueId)
                .Select(n => new NewLocationViewDto
                {
                    QueueId = n.QueueId,
                    Latitude = (double)n.Latitude,
                    Longitude = (double)n.Longitude,
                    CountryCode = n.CountryCode,
                    CityName = n.CityName,
                    Status = n.Status,
                    RequestDate = n.RequestDate,
                    FinishDate = n.FinishDate,
                    ErrorMessage = n.ErrorMessage,
                    Locality = n.Locality,
                    City = n.City
                })
                .ToListAsync(ct);
        }

        /// <summary>Szerepel-e már a helyszín a dimenzióban, vagy vár-e már feldolgozásra a sorban.</summary>
        public async Task<bool> IsTrackedAsync(double latitude, double longitude, CancellationToken ct)
        {
            var inDimension = await locationRepository.GetAll().AnyAsync(l =>
                Math.Abs((double)l.Latitude - latitude) < SameLocationTolerance &&
                Math.Abs((double)l.Longitude - longitude) < SameLocationTolerance, ct);
            if (inDimension) return true;

            return await repository.GetAll().AnyAsync(n =>
                n.Status != "Failed" && n.Status != "Error" &&
                Math.Abs((double)n.Latitude - latitude) < SameLocationTolerance &&
                Math.Abs((double)n.Longitude - longitude) < SameLocationTolerance, ct);
        }

        public async Task<NewLocationViewDto> CreateAsync(NewLocationCreateDto dto)
        {
            // Az állapot 'Pending', a felvétel idejét (RequestDate) az adatbázis alapértéke tölti ki.
            var entity = new NewLocation
            {
                Latitude = Math.Round((decimal)dto.Latitude, 6),
                Longitude = Math.Round((decimal)dto.Longitude, 6),
                CountryCode = dto.CountryCode.Trim().ToUpperInvariant(),
                CityName = Clean(dto.CityName),
                Locality = Clean(dto.Locality),
                City = Clean(dto.City)
            };
            await repository.CreateAsync(entity);

            return new NewLocationViewDto
            {
                QueueId = entity.QueueId,
                Latitude = (double)entity.Latitude,
                Longitude = (double)entity.Longitude,
                CountryCode = entity.CountryCode,
                CityName = entity.CityName,
                Status = entity.Status,
                RequestDate = entity.RequestDate,
                FinishDate = entity.FinishDate,
                ErrorMessage = entity.ErrorMessage,
                Locality = entity.Locality,
                City = entity.City
            };
        }

        private static string? Clean(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }
    }
}
