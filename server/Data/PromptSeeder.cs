using DiveApi.Models;
using MongoDB.Driver;

namespace DiveApi.Data;

public static class PromptSeeder
{
    public static async Task SeedAsync(IMongoDatabase database)
    {
        var prompts = database.GetCollection<PromptDocument>("prompts");
        if (await prompts.CountDocumentsAsync(FilterDefinition<PromptDocument>.Empty) == 0)
        {
            await prompts.InsertManyAsync(BuildSeedPrompts());
        }

        var stats = database.GetCollection<AnswerStatDocument>("answer_stats");
        var index = new CreateIndexModel<AnswerStatDocument>(
            Builders<AnswerStatDocument>.IndexKeys
                .Ascending(stat => stat.PromptId)
                .Ascending(stat => stat.NormalizedAnswer),
            new CreateIndexOptions { Unique = true });

        await stats.Indexes.CreateOneAsync(index);
    }

    private static List<PromptDocument> BuildSeedPrompts() =>
    [
        Prompt(
            "A green fruit or vegetable",
            Answer("Broccoli", Tiers.Plankton),
            Answer("Cucumber", Tiers.Plankton),
            Answer("Avocado", Tiers.TooClever),
            Answer("Zucchini", Tiers.TooClever),
            Answer("Kiwi", Tiers.TooClever),
            Answer("Green apple", Tiers.Schooler),
            Answer("Lime", Tiers.Schooler),
            Answer("Edamame", Tiers.Schooler),
            Answer("Okra", Tiers.Rare),
            Answer("Bok choy", Tiers.Rare),
            Answer("Brussels sprouts", Tiers.Rare),
            Answer("Watercress", Tiers.DeepCut),
            Answer("Romanesco", Tiers.DeepCut),
            Answer("Finger lime", Tiers.OneInAKrillion)),

        Prompt(
            "Something you might find in a junk drawer",
            Answer("Batteries", Tiers.Plankton),
            Answer("Pens", Tiers.Plankton),
            Answer("Tape", Tiers.Plankton),
            Answer("Takeout menus", Tiers.TooClever),
            Answer("Mystery keys", Tiers.TooClever),
            Answer("Single sock", Tiers.TooClever),
            Answer("Rubber bands", Tiers.Schooler),
            Answer("Paper clips", Tiers.Schooler),
            Answer("Old receipts", Tiers.Schooler),
            Answer("Birthday candles", Tiers.Rare),
            Answer("Spare buttons", Tiers.Rare),
            Answer("Picture hooks", Tiers.Rare),
            Answer("Dried out glue stick", Tiers.DeepCut),
            Answer("Hotel keycards", Tiers.DeepCut),
            Answer("Single chopstick", Tiers.OneInAKrillion)),

        Prompt(
            "A movie that can make you cry",
            Answer("Titanic", Tiers.Plankton),
            Answer("The Notebook", Tiers.Plankton),
            Answer("Up", Tiers.Plankton),
            Answer("Coco", Tiers.TooClever),
            Answer("Inside Out", Tiers.TooClever),
            Answer("The Lion King", Tiers.TooClever),
            Answer("Forrest Gump", Tiers.Schooler),
            Answer("The Green Mile", Tiers.Schooler),
            Answer("My Girl", Tiers.Schooler),
            Answer("Grave of the Fireflies", Tiers.Rare),
            Answer("The Fault in Our Stars", Tiers.Rare),
            Answer("Life Is Beautiful", Tiers.Rare),
            Answer("Dancer in the Dark", Tiers.DeepCut),
            Answer("Blue Valentine", Tiers.DeepCut),
            Answer("The Plague Dogs", Tiers.OneInAKrillion)),

        Prompt(
            "A board game you can finish in under an hour",
            Answer("Connect Four", Tiers.Plankton),
            Answer("Jenga", Tiers.Plankton),
            Answer("Candy Land", Tiers.Plankton),
            Answer("Tic Tac Toe", Tiers.TooClever),
            Answer("Checkers", Tiers.TooClever),
            Answer("Sorry", Tiers.Schooler),
            Answer("Battleship", Tiers.Schooler),
            Answer("Yahtzee", Tiers.Schooler),
            Answer("King of Tokyo", Tiers.Rare),
            Answer("Ticket to Ride", Tiers.Rare),
            Answer("Codenames", Tiers.Rare),
            Answer("Love Letter", Tiers.DeepCut),
            Answer("Skull", Tiers.DeepCut),
            Answer("Win Lose Banana", Tiers.OneInAKrillion)),

        Prompt(
            "A country that starts with the letter M",
            Answer("Mexico", Tiers.Plankton),
            Answer("Monaco", Tiers.Plankton),
            Answer("Madagascar", Tiers.TooClever),
            Answer("Maldives", Tiers.TooClever),
            Answer("Malta", Tiers.TooClever),
            Answer("Malaysia", Tiers.Schooler),
            Answer("Morocco", Tiers.Schooler),
            Answer("Mongolia", Tiers.Schooler),
            Answer("Mauritius", Tiers.Rare),
            Answer("Moldova", Tiers.Rare),
            Answer("Montenegro", Tiers.Rare),
            Answer("Mozambique", Tiers.DeepCut),
            Answer("Mauritania", Tiers.DeepCut),
            Answer("Micronesia", Tiers.OneInAKrillion)),

        Prompt(
            "A musical instrument you can carry in one hand",
            Answer("Guitar", Tiers.Plankton),
            Answer("Flute", Tiers.Plankton),
            Answer("Harmonica", Tiers.Plankton),
            Answer("Tambourine", Tiers.Plankton),
            Answer("Kazoo", Tiers.TooClever),
            Answer("Triangle", Tiers.TooClever),
            Answer("Recorder", Tiers.TooClever),
            Answer("Ukulele", Tiers.Schooler),
            Answer("Violin", Tiers.Schooler),
            Answer("Trumpet", Tiers.Schooler),
            Answer("Clarinet", Tiers.Rare),
            Answer("Ocarina", Tiers.Rare),
            Answer("Kalimba", Tiers.Rare),
            Answer("Jaw harp", Tiers.DeepCut),
            Answer("Otamatone", Tiers.OneInAKrillion)),

        Prompt(
            "A word that rhymes with \"deep\"",
            Answer("Sleep", Tiers.Plankton),
            Answer("Keep", Tiers.Plankton),
            Answer("Cheap", Tiers.Plankton),
            Answer("Jeep", Tiers.TooClever),
            Answer("Sheep", Tiers.TooClever),
            Answer("Beep", Tiers.TooClever),
            Answer("Sweep", Tiers.Schooler),
            Answer("Creep", Tiers.Schooler),
            Answer("Weep", Tiers.Schooler),
            Answer("Steep", Tiers.Rare),
            Answer("Leap", Tiers.Rare),
            Answer("Heap", Tiers.Rare),
            Answer("Peep", Tiers.DeepCut),
            Answer("Reap", Tiers.DeepCut),
            Answer("Cheep", Tiers.OneInAKrillion))
    ];

    private static PromptDocument Prompt(string category, params ValidAnswer[] answers) =>
        new() { Category = category, ValidAnswers = [.. answers] };

    private static ValidAnswer Answer(string text, string baseTier) =>
        new()
        {
            Text = text,
            Normalized = text.Trim().ToLowerInvariant(),
            BaseTier = baseTier
        };
}
