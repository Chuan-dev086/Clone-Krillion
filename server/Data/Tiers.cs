namespace DiveApi.Data;

public static class Tiers
{
    public const string Plankton = "Plankton";
    public const string TooClever = "Too Clever";
    public const string Schooler = "Schooler";
    public const string Rare = "Rare";
    public const string DeepCut = "Deep Cut";
    public const string OneInAKrillion = "One in a Krillion";
    public const string Missed = "Missed";

    private static readonly string[] Ordered =
    [
        Plankton,
        TooClever,
        Schooler,
        Rare,
        DeepCut,
        OneInAKrillion
    ];

    private static readonly int[] Points = [10, 15, 30, 60, 85, 100];

    // Each reached threshold moves a valid answer one tier toward Plankton.
    private static readonly int[] PopularityThresholds = [5, 15, 40, 100, 250];

    public static bool IsValid(string? tier) => tier is not null && Array.IndexOf(Ordered, tier) >= 0;

    public static int RankOf(string tier)
    {
        var index = Array.IndexOf(Ordered, tier);
        if (index < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(tier), tier, "Unknown tier.");
        }

        return index + 1;
    }

    public static (string Name, int Points) ScoreFor(int submissionCount, string baseTier)
    {
        var shift = PopularityThresholds.Count(threshold => submissionCount >= threshold);
        var finalIndex = Math.Max(0, RankOf(baseTier) - 1 - shift);
        return (Ordered[finalIndex], Points[finalIndex]);
    }
}
