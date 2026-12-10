// Check (decision 33, structure B): "check a push before you send it". Free, no sign-up.
// Step 1 (this file's first version): the free checks as one list, each on its own page, and the lead to Watch.
import React from "react";
import { useAuth0 } from "@auth0/auth0-react";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { MAIN_NAV } from "../../nav.js";
import { ToolList } from "../tools/ToolsHub";

export default function Check() {
  const { isAuthenticated } = useAuth0();
  return (
    <AppShell
      title="Check a push before you send it"
      description="Free push notification checks: where phones cut it off, a grade against retail pushes, the offer it names, emoji, and when retail apps push."
      path="/check"
      width="max-w-3xl"
      className="space-y-6"
      index={!isAuthenticated}
    >
      <PageHead kicker="Check" title="Check a push before you send it" purpose={MAIN_NAV[2].purpose} />
      <ToolList />
      <p className="text-sm text-slate-600">Nothing you paste is stored. The benchmarks are shares of retail pushes tracked by NotiFlow, read as directional.</p>
      <NextStep to="/watch">See what your rivals sent this week</NextStep>
    </AppShell>
  );
}
