using DiveApi.Data;
using DiveApi.Models;
using DiveApi.Services;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DiveApi.Endpoints;

public static class DiveEndpoints
{
    private const int DiveSize = 7;
    private const int MaxSampleAnswers = 3;
    private const int MetersPerPoint = 10;

    public static void MapDiveEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/dive");
        group.MapGet("/today", GetTodayAsync);
        group.MapPost("/submit", SubmitAsync);
    }

    private static async Task<IResult> GetTodayAsync(IMongoDatabase database)
    {
        // Project only public fields so valid answers never leave the server here.
        // ponytail: in-memory shuffle is fine for small seed pools; switch to $sample if the collection grows large.
        var allPrompts = await database.GetCollection<PromptDocument>("prompts")
            .Find(FilterDefinition<PromptDocument>.Empty)
            .Project(prompt => new { prompt.Id, prompt.Category })
            .ToListAsync();

        var prompts = allPrompts
            .OrderBy(_ => Random.Shared.Next())
            .Take(DiveSize)
            .Select(prompt => new DivePromptResponse(prompt.Id!, prompt.Category));

        return Results.Ok(prompts);
    }

    private static async Task<IResult> SubmitAsync(
        [FromBody] SubmitAnswerRequest request,
        IMongoDatabase database,
        OllamaJudge ollamaJudge)
    {
        if (string.IsNullOrWhiteSpace(request.PromptId) || !ObjectId.TryParse(request.PromptId, out _))
        {
            return Results.BadRequest(new { message = "A valid promptId is required." });
        }

        var prompts = database.GetCollection<PromptDocument>("prompts");
        var prompt = await prompts.Find(item => item.Id == request.PromptId).FirstOrDefaultAsync();
        if (prompt is null)
        {
            return Results.NotFound(new { message = "Prompt not found." });
        }

        var samples = prompt.ValidAnswers
            .OrderByDescending(answer => Tiers.RankOf(answer.BaseTier))
            .Take(MaxSampleAnswers)
            .Select(answer => answer.Text)
            .ToList();

        if (request.TimedOut)
        {
            return Results.Ok(Missed(samples));
        }

        var submittedAnswer = (request.Answer ?? string.Empty).Trim();
        var normalized = submittedAnswer.ToLowerInvariant();
        if (normalized.Length == 0)
        {
            return Results.Ok(Missed(samples));
        }

        var match = prompt.ValidAnswers.FirstOrDefault(answer => answer.Normalized == normalized);
        if (match is null)
        {
            var judgment = await ollamaJudge.JudgeAsync(prompt.Category, submittedAnswer);
            if (judgment is null || !judgment.Valid)
            {
                return Results.Ok(Missed(samples));
            }

            match = new ValidAnswer
            {
                Text = submittedAnswer,
                Normalized = normalized,
                BaseTier = judgment.BaseTier
            };

            await AddValidAnswerAsync(prompts, prompt.Id!, match);
        }

        var stats = database.GetCollection<AnswerStatDocument>("answer_stats");
        var count = await IncrementCountAsync(stats, prompt.Id!, normalized);
        var (tier, points) = Tiers.ScoreFor(count, match.BaseTier);

        return Results.Ok(new SubmitAnswerResponse(
            Valid: true,
            Tier: tier,
            Points: points,
            MetersAdded: points * MetersPerPoint,
            SampleRareAnswers: samples));
    }

    private static SubmitAnswerResponse Missed(IReadOnlyList<string> samples) =>
        new(false, Tiers.Missed, 0, 0, samples);

    private static async Task AddValidAnswerAsync(
        IMongoCollection<PromptDocument> prompts,
        string promptId,
        ValidAnswer answer)
    {
        // Push only when no existing answer already owns this normalized form.
        var filter = Builders<PromptDocument>.Filter.And(
            Builders<PromptDocument>.Filter.Eq(prompt => prompt.Id, promptId),
            Builders<PromptDocument>.Filter.Not(
                Builders<PromptDocument>.Filter.ElemMatch(
                    prompt => prompt.ValidAnswers,
                    existing => existing.Normalized == answer.Normalized)));
        var update = Builders<PromptDocument>.Update.Push(prompt => prompt.ValidAnswers, answer);

        await prompts.UpdateOneAsync(filter, update);
    }

    private static async Task<int> IncrementCountAsync(
        IMongoCollection<AnswerStatDocument> stats,
        string promptId,
        string normalizedAnswer)
    {
        var filter = Builders<AnswerStatDocument>.Filter.And(
            Builders<AnswerStatDocument>.Filter.Eq(stat => stat.PromptId, promptId),
            Builders<AnswerStatDocument>.Filter.Eq(stat => stat.NormalizedAnswer, normalizedAnswer));
        var update = Builders<AnswerStatDocument>.Update.Inc(stat => stat.Count, 1);
        var options = new FindOneAndUpdateOptions<AnswerStatDocument>
        {
            IsUpsert = true,
            ReturnDocument = ReturnDocument.After
        };

        try
        {
            var stat = await stats.FindOneAndUpdateAsync(filter, update, options);
            return stat.Count;
        }
        catch (MongoWriteException ex) when (ex.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            // Two first-time submissions can race to upsert; the row now exists, so increment it again.
            var stat = await stats.FindOneAndUpdateAsync(filter, update, options);
            return stat.Count;
        }
    }
}
