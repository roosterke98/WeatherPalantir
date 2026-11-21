namespace WeatherPalantir.Data
{
    /// <summary>
    /// Általános repository. Az adattárház tábláit az ETL tölti, ezért az alkalmazás jellemzően csak olvas
    /// (<see cref="GetAll"/>, amelyre a Logic réteg LINQ lekérdezéseket épít); írni csak a betöltési sorba kell.
    /// </summary>
    public class Repository<T> where T : class
    {
        WeatherContext ctx;

        public Repository(WeatherContext ctx)
        {
            this.ctx = ctx;
        }

        public async Task CreateAsync(T entity)
        {
            ctx.Set<T>().Add(entity);
            await ctx.SaveChangesAsync();
        }

        public T? FindById(params object[] id)
        {
            return ctx.Set<T>().Find(id);
        }

        public IQueryable<T> GetAll()
        {
            return ctx.Set<T>();
        }
    }
}
