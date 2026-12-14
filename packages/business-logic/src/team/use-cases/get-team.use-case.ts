import { teamRepository } from "@playbook/file-system";
import { teamSchema, type TeamEntity } from "../team.entity";

export async function getTeamUseCase(platformFolder: string): Promise<TeamEntity | null> {
  const stored = await teamRepository.read(platformFolder);
  // An unusable file counts as no team, so the user can fill it in again.
  return teamSchema.safeParse(stored).data ?? null;
}
