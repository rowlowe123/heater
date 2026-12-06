/** The single question every matchup asks. Keep it fixed so votes mean one thing. */
export const VOTE_PROMPT = "Which take is hotter?";
export const VOTE_PROMPT_HINT = "The more outrageous one — the take least likely to come true.";

/** A matchup token is valid for this long after it is issued. */
export const MATCHUP_TTL_MINUTES = 60;
/** Votes cast faster than this after the pair appeared are kept but excluded from ratings. */
export const MIN_HUMAN_VOTE_MS = 400;
/** Per-voter and per-IP vote limits, per minute. */
export const VOTES_PER_MINUTE_PER_VOTER = 40;
export const VOTES_PER_MINUTE_PER_IP = 150;
/** How many of a voter's recent matchups to avoid repeating. */
export const RECENT_PAIR_WINDOW = 50;
/** A take is "provisional" on the leaderboard until it has this many comparisons. */
export const PROVISIONAL_MIN_COMPARISONS = 10;

export const VOTER_COOKIE = "ht_voter";
export const ADMIN_COOKIE = "ht_admin";
