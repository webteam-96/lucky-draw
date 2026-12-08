using LuckyDraw.Api.Events;

namespace LuckyDraw.Api.Tests;

public class SampleFileTests
{
    [Fact]
    public void The_downloadable_sample_file_imports_cleanly()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "../../../../../frontend/public/sample-names.xlsx");
        using var f = File.OpenRead(path);
        var r = ParticipantImporter.Read(f);
        Assert.Null(r.Error);
        Assert.Equal(5, r.Entries.Count);
        Assert.Equal(("0001", "Asha Naik"), (r.Entries[0].DisplayId, r.Entries[0].Name));
    }
}
