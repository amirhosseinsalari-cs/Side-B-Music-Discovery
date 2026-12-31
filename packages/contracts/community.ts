export type Circle = {
  id: string;
  title: string;
  mode: "room" | "battle" | "relay";
  closed: boolean;
  host: boolean;
  invite: string | null;
  joined: number;
  entries: {
    id: string;
    mine: boolean;
    track: string;
    note: string;
    alias: string | null;
    votes: number | null;
    voted: boolean;
    replies: { id: string; body: string; mine: boolean }[];
  }[];
};
export type Secret = {
  id: string;
  mood: string;
  mine: boolean;
  track: string | null;
  thanks: boolean;
  agreed: boolean;
  alias: string | null;
};
export type CircleData = { circles: Circle[]; secrets: Secret[] };
export type DuetVote = { track: string; score: number; mine: number };
