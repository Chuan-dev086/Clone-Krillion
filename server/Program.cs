using DiveApi.Data;
using DiveApi.Endpoints;
using DiveApi.Services;
using MongoDB.Driver;

var builder = WebApplication.CreateBuilder(args);

var mongoConnectionString = builder.Configuration["MongoDB:ConnectionString"] ?? "mongodb://localhost:27017";
var mongoDatabaseName = builder.Configuration["MongoDB:DatabaseName"] ?? "MyAppDb";
var ollamaBaseUrl = builder.Configuration["Ollama:BaseUrl"] ?? "http://localhost:11434";
var ollamaTimeoutSeconds = builder.Configuration.GetValue<int?>("Ollama:TimeoutSeconds") ?? 10;

builder.Services.AddSingleton(new MongoClient(mongoConnectionString));
builder.Services.AddSingleton(serviceProvider =>
    serviceProvider.GetRequiredService<MongoClient>().GetDatabase(mongoDatabaseName));

builder.Services.AddHttpClient<OllamaJudge>(client =>
{
    client.BaseAddress = new Uri($"{ollamaBaseUrl.TrimEnd('/')}/");
    client.Timeout = TimeSpan.FromSeconds(Math.Max(1, ollamaTimeoutSeconds));
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Client", policy =>
    {
        policy.WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

await PromptSeeder.SeedAsync(app.Services.GetRequiredService<IMongoDatabase>());

app.UseCors("Client");
app.MapDiveEndpoints();

app.Run();
