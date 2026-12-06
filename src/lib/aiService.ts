import { Bookmark } from './bookmarkParser';

export interface CategorizedBookmark extends Bookmark { category: string }
export interface AIAnalysisResult { categories: string[]; bookmarks: CategorizedBookmark[] }

const NIM_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MODEL = 'nvidia/nemotron-3.5-bolt-e4b';

async function complete(apiKey: string, system: string, input: unknown, maxTokens: number) {
    const response = await fetch(NIM_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(input) }], temperature: 0.2, max_tokens: maxTokens }),
    });
    if (!response.ok) throw new Error(`AI service request failed (${response.status}). Check your API key and model access.`);
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('The AI returned an empty response.');
    try { return JSON.parse(content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()); }
    catch { throw new Error('The AI returned an invalid response. Please try again.'); }
}

export async function analyzeBookmarks(bookmarks: Bookmark[], apiKey: string): Promise<AIAnalysisResult> {
    const result: CategorizedBookmark[] = [];
    const knownCategories: string[] = [];
    // Process every bookmark in bounded batches; IDs are local to each batch.
    for (let start = 0; start < bookmarks.length; start += 50) {
        const batch = bookmarks.slice(start, start + 50);
        const parsed = await complete(apiKey, `Organize the bookmarks into useful, specific collections. Reuse existing collection names when appropriate. Return only JSON: {"bookmarks":[{"id":0,"category":"name"}]}. Include every ID exactly once.`, {
            existingCategories: knownCategories,
            bookmarks: batch.map((b, id) => ({ id, title: b.title, url: b.url })),
        }, 4000);
        const assignments = new Map<number, string>();
        if (Array.isArray(parsed.bookmarks)) for (const item of parsed.bookmarks) {
            if (Number.isInteger(item.id) && item.id >= 0 && item.id < batch.length && typeof item.category === 'string' && item.category.trim()) assignments.set(item.id, item.category.trim());
        }
        batch.forEach((bookmark, id) => {
            const category = assignments.get(id) || 'Other';
            if (!knownCategories.includes(category)) knownCategories.push(category);
            result.push({ ...bookmark, category });
        });
    }
    return { categories: knownCategories, bookmarks: result };
}

export async function askAI(query: string, bookmarks: CategorizedBookmark[], apiKey: string): Promise<CategorizedBookmark[]> {
    const matches: CategorizedBookmark[] = [];
    for (let start = 0; start < bookmarks.length; start += 100) {
        const batch = bookmarks.slice(start, start + 100);
        const parsed = await complete(apiKey, 'Find bookmarks relevant to the query. Return only JSON in the form {"relevantIds":[0,1]}; use an empty array if none match.', { query, bookmarks: batch.map((b, id) => ({ id, title: b.title, url: b.url, category: b.category })) }, 1000);
        const ids: unknown[] = Array.isArray(parsed.relevantIds) ? parsed.relevantIds : [];
        for (const id of new Set(ids)) if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < batch.length) matches.push(batch[id]);
    }
    return matches;
}
