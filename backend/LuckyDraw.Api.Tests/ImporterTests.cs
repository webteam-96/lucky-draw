using LuckyDraw.Api.Events;

namespace LuckyDraw.Api.Tests;

public class ImporterTests
{
    static readonly object?[] Header =
        ["Added Time", "IP Address", "Name", "Mobile", "Email", "Club Name", "Spouse Name", "Spouse Mobile", "Registration", null];

    [Fact]
    public void Applies_refund_duplicate_and_numbering_rules_like_the_real_report()
    {
        var file = Xlsx.Build(
            Header,
            ["t", null, "Asha  Rao ", 9822122551d, "a@x", "Club A", "Ravi Rao", 9800000000d, null, null],
            ["t", null, "Refund Person", 9811111111d, "r@x", "Club B", null, null, null, "REFUNDED"],   // marker in unnamed column
            ["t", null, "asha rao", 9822122551d, "a@x", "Club A", null, null, null, null],               // same name+mobile → duplicate
            ["t", null, "Asha Rao", 9733333333d, "z@x", "Club C", null, null, null, null],               // same name, other mobile → kept
            [null, null, null, null, null, null, null, null, null, null],                              // empty row
            ["t", null, "  ", 9744444444d, "n@x", "Club D", null, null, null, null],                   // no name
            ["t", null, "Mohan Das", null, "m@x", "Club E", null, null, null, null]);

        var r = ParticipantImporter.Read(file);

        Assert.Null(r.Error);
        Assert.Equal(6, r.RowsRead);
        Assert.Equal(["0001 Asha Rao", "0002 Asha Rao", "0003 Mohan Das"], r.Entries.Select(e => $"{e.DisplayId} {e.Name}"));
        Assert.Equal(["Refunded", "Duplicate", "No name"], r.Skipped.Select(s => s.Reason));
        Assert.Equal(3, r.Skipped.Single(s => s.Reason == "Refunded").Row);
        Assert.DoesNotContain(r.Entries, e => e.Name.Contains("Ravi")); // spouses are not entries
        Assert.NotNull(r.Entries[0].MobileHash);
        Assert.DoesNotContain("9822122551", r.Entries[0].MobileHash!);   // only a hash is kept
        Assert.Null(r.Entries[2].MobileHash);
    }

    [Fact]
    public void Uses_own_id_column_when_every_row_has_one()
    {
        var r = ParticipantImporter.Read(Xlsx.Build(["ID", "Name"], ["A-7", "One"], ["B-9", "Two"]));
        Assert.Equal(["A-7", "B-9"], r.Entries.Select(e => e.DisplayId));
    }

    [Fact]
    public void Ids_widen_past_9999()
    {
        var r = ParticipantImporter.Read(Xlsx.People(10_000));
        Assert.Equal("00001", r.Entries[0].DisplayId);
        Assert.Equal("10000", r.Entries[^1].DisplayId);
    }

    [Fact]
    public void Missing_name_column_is_a_clear_error()
    {
        var r = ParticipantImporter.Read(Xlsx.Build(["Email"], ["x@y"]));
        Assert.Equal("No \"Name\" column found. Check the first row of the sheet has a column called Name.", r.Error);
    }

    [Fact]
    public void Not_an_excel_file_is_a_clear_error()
    {
        var r = ParticipantImporter.Read(new MemoryStream("hello"u8.ToArray()));
        Assert.Equal("This isn't an Excel (.xlsx) file. Save it as .xlsx and try again.", r.Error);
    }
}
