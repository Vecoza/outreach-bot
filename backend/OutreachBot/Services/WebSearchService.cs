using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;

namespace OutreachBot.Services;

public interface IWebSearchService
{
    Task<string> SearchAsync(string query, int numResults = 5);
}

public class SerperWebSearchService(HttpClient http, IConfiguration config) : IWebSearchService
{
    private readonly string _apiKey = config["Serper:ApiKey"]
        ?? throw new InvalidOperationException("Serper API key nije konfigurisan");

    public async Task<string> SearchAsync(string query, int numResults = 5)
    {
        http.DefaultRequestHeaders.Clear();
        http.DefaultRequestHeaders.Add("X-API-KEY", _apiKey);

        var body = JsonSerializer.Serialize(new { q = query, num = numResults });
        var response = await http.PostAsync(
            "https://google.serper.dev/search",
            new StringContent(body, Encoding.UTF8, "application/json"));

        if (!response.IsSuccessStatusCode)
            return $"Pretraga nije uspjela: {response.StatusCode}";

        var raw = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(raw);
        var sb = new StringBuilder();

        if (doc.RootElement.TryGetProperty("organic", out var organic))
        {
            foreach (var result in organic.EnumerateArray().Take(numResults))
            {
                var title = result.TryGetProperty("title", out var t) ? t.GetString() : "";
                var link = result.TryGetProperty("link", out var l) ? l.GetString() : "";
                var snippet = result.TryGetProperty("snippet", out var s) ? s.GetString() : "";
                sb.AppendLine($"• {title}");
                sb.AppendLine($"  URL: {link}");
                sb.AppendLine($"  {snippet}");
                sb.AppendLine();
            }
        }

        if (doc.RootElement.TryGetProperty("answerBox", out var box))
        {
            if (box.TryGetProperty("answer", out var ans))
                sb.Insert(0, $"Direktan odgovor: {ans.GetString()}\n\n");
            else if (box.TryGetProperty("snippet", out var snip))
                sb.Insert(0, $"Direktan odgovor: {snip.GetString()}\n\n");
        }

        return sb.Length > 0 ? sb.ToString() : "Nema rezultata pretrage.";
    }
}