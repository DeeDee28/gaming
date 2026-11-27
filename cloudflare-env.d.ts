declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    OPENAI_API_KEY?: string;
    ARENA_ANALYSIS_ENABLED?: string;
    ARENA_ANALYSIS_DAILY_LIMIT?: string;
  }
}
