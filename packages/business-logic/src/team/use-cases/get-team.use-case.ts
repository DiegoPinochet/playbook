import { teamRepository } from "@playbook/file-system";
import { teamSchema, type TeamEntity } from "../team.entity";

export async function getTeamUseCase(platformFolder: string): Promise<TeamEntity | null> {
  const stored = await teamRepository.read(platformFolder);
  return stored === null ? null : teamSchema.parse(stored);
}
