// Shared limits. AgentDNS rejects a summary over 200 characters; a listing name is at most 100.
export const NAME_LIMIT = 100;
export const SUMMARY_LIMIT = 200;

/** The most characters of what an assistant reads, its rule and what it asks before acting (each). */
export const PURPOSE_LIMIT = 120;
