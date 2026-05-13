using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;

namespace OutreachBot.Services;

public interface IAnthropicService
{
    Task<string> CompleteAsync(string systemPrompt, string userMessage, bool useWebSearch = false);
}

public class AnthropicService(
    HttpClient http,
    IWebSearchService webSearch,
    IConfiguration config) : IAnthropicService
{
    private readonly string _ollamaUrl = config["Ollama:Url"] ?? "http://localhost:11434/api/chat";
    private readonly string _model = config["Ollama:Model"] ?? "qwen2.5:14b";

    public async Task<string> CompleteAsync(string systemPrompt, string userMessage, bool useWebSearch = false)
    {
        var finalMessage = userMessage;
        if (useWebSearch)
        {
            var searchQuery = ExtractSearchQuery(userMessage);
            var searchResults = await webSearch.SearchAsync(searchQuery);
            finalMessage = $"""
                Rezultati web pretrage za "{searchQuery}":

                {searchResults}

                ---
                Na osnovu gornjih rezultata pretrage, odgovori na sljedeći zadatak:

                {userMessage}
                """;
        }

        var body = new
        {
            model = _model,
            stream = false,
            options = new { temperature = 0.3, num_predict = 2000 },
            messages = new[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user",   content = finalMessage }
            }
        };

        var json = JsonSerializer.Serialize(body);
        var response = await http.PostAsync(_ollamaUrl,
            new StringContent(json, Encoding.UTF8, "application/json"));

        if (!response.IsSuccessStatusCode)
        {
            var err = await response.Content.ReadAsStringAsync();
            throw new HttpRequestException($"Ollama greška {response.StatusCode}: {err}");
        }

        var raw = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(raw);
        return doc.RootElement
                  .GetProperty("message")
                  .GetProperty("content")
                  .GetString() ?? "";
    }

    private static string ExtractSearchQuery(string message)
    {
        var lines = message.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        var firstLine = lines.FirstOrDefault() ?? message;
        firstLine = firstLine
            .Replace("Analiziraj firmu na stranici", "")
            .Replace("Pretraži firmu", "")
            .Replace("Pronađi sve otvorene IT/dev pozicije na", "jobs at")
            .Trim();
        return firstLine.Length > 120 ? firstLine[..120] : firstLine;
    }
}