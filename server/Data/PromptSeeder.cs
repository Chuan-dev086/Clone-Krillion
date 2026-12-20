using DiveApi.Models;
using MongoDB.Driver;

namespace DiveApi.Data;

public static class PromptSeeder
{
    public static async Task SeedAsync(IMongoDatabase database)
    {
        var prompts = database.GetCollection<PromptDocument>("prompts");
        var existingCategories = (await prompts
                .Find(FilterDefinition<PromptDocument>.Empty)
                .Project(prompt => prompt.Category)
                .ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var missingPrompts = BuildSeedPrompts()
            .Where(prompt => !existingCategories.Contains(prompt.Category))
            .ToList();

        if (missingPrompts.Count > 0)
        {
            await prompts.InsertManyAsync(missingPrompts);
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
            Answer("Cheep", Tiers.OneInAKrillion)),

        Prompt(
            "A breakfast food eaten warm",
            Answer("Pancakes", Tiers.Plankton),
            Answer("Eggs", Tiers.Plankton),
            Answer("Toast", Tiers.Plankton),
            Answer("Oatmeal", Tiers.TooClever),
            Answer("Waffles", Tiers.TooClever),
            Answer("Bacon", Tiers.TooClever),
            Answer("French toast", Tiers.Schooler),
            Answer("Hash browns", Tiers.Schooler),
            Answer("Breakfast burrito", Tiers.Schooler),
            Answer("Grits", Tiers.Rare),
            Answer("Congee", Tiers.Rare),
            Answer("Shakshuka", Tiers.Rare),
            Answer("Chilaquiles", Tiers.DeepCut),
            Answer("Kaya toast", Tiers.OneInAKrillion)),

        Prompt(
            "A pizza topping other than cheese",
            Answer("Pepperoni", Tiers.Plankton),
            Answer("Mushrooms", Tiers.Plankton),
            Answer("Sausage", Tiers.Plankton),
            Answer("Olives", Tiers.TooClever),
            Answer("Pineapple", Tiers.TooClever),
            Answer("Onions", Tiers.TooClever),
            Answer("Jalapenos", Tiers.Schooler),
            Answer("Spinach", Tiers.Schooler),
            Answer("Basil", Tiers.Schooler),
            Answer("Anchovies", Tiers.Rare),
            Answer("Artichoke hearts", Tiers.Rare),
            Answer("Prosciutto", Tiers.Rare),
            Answer("Fig", Tiers.DeepCut),
            Answer("Bottarga", Tiers.OneInAKrillion)),

        Prompt(
            "A sci-fi movie released before 2000",
            Answer("Star Wars", Tiers.Plankton),
            Answer("The Matrix", Tiers.Plankton),
            Answer("Jurassic Park", Tiers.Plankton),
            Answer("Back to the Future", Tiers.TooClever),
            Answer("Alien", Tiers.TooClever),
            Answer("Blade Runner", Tiers.TooClever),
            Answer("The Fifth Element", Tiers.Schooler),
            Answer("Terminator 2", Tiers.Schooler),
            Answer("Gattaca", Tiers.Schooler),
            Answer("Dark City", Tiers.Rare),
            Answer("Forbidden Planet", Tiers.Rare),
            Answer("Solaris", Tiers.Rare),
            Answer("Fantastic Planet", Tiers.DeepCut),
            Answer("Stalker", Tiers.OneInAKrillion)),

        Prompt(
            "An animated Disney or Pixar movie",
            Answer("Toy Story", Tiers.Plankton),
            Answer("Frozen", Tiers.Plankton),
            Answer("Finding Nemo", Tiers.Plankton),
            Answer("Moana", Tiers.TooClever),
            Answer("Aladdin", Tiers.TooClever),
            Answer("Mulan", Tiers.TooClever),
            Answer("Ratatouille", Tiers.Schooler),
            Answer("WALL-E", Tiers.Schooler),
            Answer("Zootopia", Tiers.Schooler),
            Answer("Atlantis: The Lost Empire", Tiers.Rare),
            Answer("Treasure Planet", Tiers.Rare),
            Answer("Soul", Tiers.Rare),
            Answer("Brother Bear", Tiers.DeepCut),
            Answer("Meet the Robinsons", Tiers.OneInAKrillion)),

        Prompt(
            "A classic video game franchise",
            Answer("Mario", Tiers.Plankton),
            Answer("Minecraft", Tiers.Plankton),
            Answer("Pokemon", Tiers.Plankton),
            Answer("Zelda", Tiers.TooClever),
            Answer("Sonic", Tiers.TooClever),
            Answer("Tetris", Tiers.TooClever),
            Answer("Final Fantasy", Tiers.Schooler),
            Answer("Street Fighter", Tiers.Schooler),
            Answer("Resident Evil", Tiers.Schooler),
            Answer("Metroid", Tiers.Rare),
            Answer("Castlevania", Tiers.Rare),
            Answer("Chrono Trigger", Tiers.Rare),
            Answer("EarthBound", Tiers.DeepCut),
            Answer("Klonoa", Tiers.OneInAKrillion)),

        Prompt(
            "A card game played with a standard 52-card deck",
            Answer("Poker", Tiers.Plankton),
            Answer("Blackjack", Tiers.Plankton),
            Answer("Go Fish", Tiers.Plankton),
            Answer("Solitaire", Tiers.TooClever),
            Answer("War", Tiers.TooClever),
            Answer("Crazy Eights", Tiers.TooClever),
            Answer("Hearts", Tiers.Schooler),
            Answer("Spades", Tiers.Schooler),
            Answer("Rummy", Tiers.Schooler),
            Answer("Euchre", Tiers.Rare),
            Answer("Cribbage", Tiers.Rare),
            Answer("Canasta", Tiers.Rare),
            Answer("Pinochle", Tiers.DeepCut),
            Answer("Scopa", Tiers.OneInAKrillion)),

        Prompt(
            "A capital city in Europe",
            Answer("Paris", Tiers.Plankton),
            Answer("London", Tiers.Plankton),
            Answer("Rome", Tiers.Plankton),
            Answer("Berlin", Tiers.TooClever),
            Answer("Madrid", Tiers.TooClever),
            Answer("Amsterdam", Tiers.TooClever),
            Answer("Prague", Tiers.Schooler),
            Answer("Lisbon", Tiers.Schooler),
            Answer("Vienna", Tiers.Schooler),
            Answer("Tallinn", Tiers.Rare),
            Answer("Reykjavik", Tiers.Rare),
            Answer("Ljubljana", Tiers.Rare),
            Answer("Chisinau", Tiers.DeepCut),
            Answer("Vaduz", Tiers.OneInAKrillion)),

        Prompt(
            "A river anywhere in the world",
            Answer("Nile", Tiers.Plankton),
            Answer("Amazon", Tiers.Plankton),
            Answer("Mississippi", Tiers.Plankton),
            Answer("Thames", Tiers.TooClever),
            Answer("Danube", Tiers.TooClever),
            Answer("Yangtze", Tiers.TooClever),
            Answer("Mekong", Tiers.Schooler),
            Answer("Ganges", Tiers.Schooler),
            Answer("Colorado", Tiers.Schooler),
            Answer("Zambezi", Tiers.Rare),
            Answer("Volga", Tiers.Rare),
            Answer("Tigris", Tiers.Rare),
            Answer("Orinoco", Tiers.DeepCut),
            Answer("Okavango", Tiers.OneInAKrillion)),

        Prompt(
            "Something you forget to pack on a trip",
            Answer("Toothbrush", Tiers.Plankton),
            Answer("Phone charger", Tiers.Plankton),
            Answer("Socks", Tiers.Plankton),
            Answer("Toothpaste", Tiers.TooClever),
            Answer("Underwear", Tiers.TooClever),
            Answer("Sunglasses", Tiers.TooClever),
            Answer("Deodorant", Tiers.Schooler),
            Answer("Sunscreen", Tiers.Schooler),
            Answer("Pajamas", Tiers.Schooler),
            Answer("Power adapter", Tiers.Rare),
            Answer("Nail clippers", Tiers.Rare),
            Answer("Hairbrush", Tiers.Rare),
            Answer("Laundry bag", Tiers.DeepCut),
            Answer("Lint roller", Tiers.OneInAKrillion)),

        Prompt(
            "Something that makes a satisfying click sound",
            Answer("Light switch", Tiers.Plankton),
            Answer("Mouse", Tiers.Plankton),
            Answer("Pen", Tiers.Plankton),
            Answer("Seatbelt", Tiers.TooClever),
            Answer("Camera shutter", Tiers.TooClever),
            Answer("Keyboard", Tiers.TooClever),
            Answer("Snap", Tiers.Schooler),
            Answer("Door latch", Tiers.Schooler),
            Answer("Stapler", Tiers.Schooler),
            Answer("Mechanical watch", Tiers.Rare),
            Answer("Tupperware lid", Tiers.Rare),
            Answer("Car blinker", Tiers.Rare),
            Answer("Zippo lighter", Tiers.DeepCut),
            Answer("Castanet", Tiers.OneInAKrillion)),

        Prompt(
            "A word that is a palindrome",
            Answer("Racecar", Tiers.Plankton),
            Answer("Level", Tiers.Plankton),
            Answer("Kayak", Tiers.Plankton),
            Answer("Radar", Tiers.TooClever),
            Answer("Madam", Tiers.TooClever),
            Answer("Civic", Tiers.TooClever),
            Answer("Refer", Tiers.Schooler),
            Answer("Noon", Tiers.Schooler),
            Answer("Rotor", Tiers.Schooler),
            Answer("Deified", Tiers.Rare),
            Answer("Tenet", Tiers.Rare),
            Answer("Repaper", Tiers.Rare),
            Answer("Rotator", Tiers.DeepCut),
            Answer("Tattarrattat", Tiers.OneInAKrillion)),

        Prompt(
            "A word that contains a silent letter",
            Answer("Knife", Tiers.Plankton),
            Answer("Knight", Tiers.Plankton),
            Answer("Knee", Tiers.Plankton),
            Answer("Write", Tiers.TooClever),
            Answer("Ghost", Tiers.TooClever),
            Answer("Island", Tiers.TooClever),
            Answer("Doubt", Tiers.Schooler),
            Answer("Honest", Tiers.Schooler),
            Answer("Psychology", Tiers.Schooler),
            Answer("Pneumonia", Tiers.Rare),
            Answer("Gnome", Tiers.Rare),
            Answer("Subtle", Tiers.Rare),
            Answer("Rendezvous", Tiers.DeepCut),
            Answer("Phlegm", Tiers.OneInAKrillion)),

        Prompt(
            "An animal that lives in the deep ocean",
            Answer("Anglerfish", Tiers.Plankton),
            Answer("Giant squid", Tiers.Plankton),
            Answer("Jellyfish", Tiers.Plankton),
            Answer("Octopus", Tiers.TooClever),
            Answer("Shark", Tiers.TooClever),
            Answer("Whale", Tiers.TooClever),
            Answer("Nautilus", Tiers.Schooler),
            Answer("Goblin shark", Tiers.Schooler),
            Answer("Vampire squid", Tiers.Schooler),
            Answer("Blobfish", Tiers.Rare),
            Answer("Coelacanth", Tiers.Rare),
            Answer("Dumbo octopus", Tiers.Rare),
            Answer("Barreleye", Tiers.DeepCut),
            Answer("Siphonophore", Tiers.OneInAKrillion))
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
