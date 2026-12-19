using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace DiveApi.Models;

public sealed class PromptDocument
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    public string? DateKey { get; set; }

    public string Category { get; set; } = string.Empty;

    public List<ValidAnswer> ValidAnswers { get; set; } = [];
}

public sealed class ValidAnswer
{
    public string Text { get; set; } = string.Empty;

    public string Normalized { get; set; } = string.Empty;

    public string BaseTier { get; set; } = string.Empty;
}

public sealed class AnswerStatDocument
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    [BsonRepresentation(BsonType.ObjectId)]
    public string PromptId { get; set; } = string.Empty;

    public string NormalizedAnswer { get; set; } = string.Empty;

    public int Count { get; set; }
}

public sealed record DivePromptResponse(string Id, string Category);

public sealed record SubmitAnswerRequest(string? PromptId, string? Answer, bool TimedOut);

public sealed record SubmitAnswerResponse(
    bool Valid,
    string Tier,
    int Points,
    int MetersAdded,
    IReadOnlyList<string> SampleRareAnswers);
