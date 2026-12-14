import { useEffect } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster, TooltipProvider } from "@playbook/ui";
import { useSettingsStore } from "./_stores/settings.store";
import { OnboardingPage } from "./app/onboarding/page";
import { OpponentsPage } from "./app/opponents/page";
import { OpponentDetailPage } from "./app/opponents/opponent-detail.page";
import { MatchEditorPage } from "./app/matches/match-editor.page";
import { PlayerReportPage } from "./app/matches/player-report.page";
import { SettingsPage } from "./app/settings/page";
import { TourGuide } from "./_components/tour/tour-guide";

export function App() {
  const { load, ready, settings, platformSport } = useSettingsStore();

  useEffect(() => {
    void load();
  }, [load]);

  if (!ready) return null;

  const onboarded = Boolean(settings.platformFolder && platformSport);

  return (
    <TooltipProvider delayDuration={150}>
      <HashRouter>
        <Routes>
          <Route
            path="/"
            element={
              onboarded ? (
                <Navigate to="/opponents" replace />
              ) : (
                <Navigate to="/onboarding" replace />
              )
            }
          />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/opponents" element={<OpponentsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/opponents/:opponentSlug" element={<OpponentDetailPage />} />
          <Route
            path="/opponents/:opponentSlug/matches/:matchSlug"
            element={<MatchEditorPage />}
          />
          <Route
            path="/opponents/:opponentSlug/matches/:matchSlug/players"
            element={<PlayerReportPage />}
          />
        </Routes>
        <TourGuide />
      </HashRouter>
      <Toaster />
    </TooltipProvider>
  );
}
