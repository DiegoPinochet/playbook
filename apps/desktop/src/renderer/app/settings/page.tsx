import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@playbook/ui";
import { AppShell } from "@/_components/app-shell";
import { useSettingsStore } from "@/_stores/settings.store";
import { TagsTab } from "./_components/tags-tab";
import { TeamTab } from "./_components/team-tab";

export function SettingsPage() {
  const platform = useSettingsStore((s) => s.settings.platformFolder);
  const [params, setParams] = useSearchParams();

  if (!platform) return null;

  return (
    <AppShell crumbs={[{ label: "Opponents", to: "/opponents" }, { label: "Settings" }]}>
      <div className="w-full overflow-auto p-6">
        <Tabs
          value={params.get("tab") === "team" ? "team" : "tags"}
          onValueChange={(tab) => setParams({ tab }, { replace: true })}
          className="mx-auto max-w-3xl"
        >
          <TabsList>
            <TabsTrigger value="tags">Tags</TabsTrigger>
            <TabsTrigger value="team">Your team</TabsTrigger>
          </TabsList>
          {/* Both stay mounted so switching tabs doesn't lose text being typed. */}
          <TabsContent value="tags" forceMount className="mt-4 data-[state=inactive]:hidden">
            <TagsTab platform={platform} />
          </TabsContent>
          <TabsContent value="team" forceMount className="mt-4 data-[state=inactive]:hidden">
            <TeamTab platform={platform} />
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}
