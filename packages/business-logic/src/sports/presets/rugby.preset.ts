import type { SportPreset } from "./index";

export const RUGBY_PRESET: SportPreset = {
  sport: "rugby",
  tags: [
    {
      id: "lineout",
      label: "Lineout",
      color: "#3b82f6",
      group: "set-piece",
      description:
        "From just before the throw until the ball leaves the lineout or the maul that follows ends.",
    },
    {
      id: "scrum",
      label: "Scrum",
      color: "#eab308",
      group: "set-piece",
      description:
        "From both packs setting up until the ball is out or the referee stops play. Include each reset as its own moment.",
    },
    {
      id: "set-piece",
      label: "Set-piece",
      color: "#60a5fa",
      group: "set-piece",
      kind: "detail",
      description: "The moment is a lineout, scrum or restart.",
    },
    {
      id: "breakdown",
      label: "Breakdown",
      color: "#22c55e",
      group: "phase",
      description: "A ruck after a tackle, from the tackle until the ball is played away.",
    },
    {
      id: "attack",
      label: "Attack",
      color: "#ef4444",
      group: "phase",
      kind: "detail",
      description:
        "The scouted team has the ball. At a lineout or scrum, the scouted team throws in or feeds.",
    },
    {
      id: "defence",
      label: "Defence",
      color: "#f97316",
      group: "phase",
      kind: "detail",
      description:
        "The other team has the ball. At a lineout or scrum, the other team throws in or feeds.",
    },
    {
      id: "kicking",
      label: "Kicking",
      color: "#facc15",
      group: "phase",
      description:
        "A kick in open play, at goal, to touch or to restart. From just before the kick until the ball is caught or dead.",
    },
    {
      id: "try",
      label: "Try",
      color: "#16a34a",
      group: "outcome",
      description:
        "The ball is grounded in the in-goal area. Start at the attack that leads to it. Confirm with the celebration, the conversion or the score changing.",
    },
    {
      id: "turnover",
      label: "Turnover",
      color: "#10b981",
      group: "outcome",
      description:
        "The team with the ball loses it to the other team in play, or loses its own lineout or scrum. Ordinary kicks don't count.",
    },
    {
      id: "linebreak",
      label: "Linebreak",
      color: "#fb7185",
      group: "outcome",
      description:
        "The ball carrier gets cleanly through the defensive line. Beating one tackler isn't enough.",
    },
    {
      id: "missed-tackle",
      label: "Missed tackle",
      color: "#dc2626",
      group: "outcome",
      description: "A defender makes contact or dives at the ball carrier, who carries on.",
    },
    {
      id: "ours",
      label: "Ours",
      color: "#2563eb",
      group: "team",
      description: "The action belongs to your own team. Used only when your team is playing.",
    },
    {
      id: "rivals",
      label: "Rivals",
      color: "#e11d48",
      group: "team",
      description:
        "The action belongs to the team playing against yours. Used only when your team is playing.",
    },
  ],
};
