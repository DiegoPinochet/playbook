import { teamRepository } from "@playbook/file-system";
import { teamSchema, type TeamEntity } from "../team.entity";

export async function saveTeamUseCase(
  platformFolder: string,
  input: TeamEntity
): Promise<TeamEntity> {
  const team = teamSchema.parse(input);
  await teamRepository.write(platformFolder, team);
  return team;
}
