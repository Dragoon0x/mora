import { useEffect, type ReactNode } from "react";
import { Route, Switch } from "wouter";
import { ProjectsListRoute } from "@/routes/ProjectsListRoute";
import { ProjectRoute } from "@/routes/ProjectRoute";
import { SettingsRoute } from "@/routes/SettingsRoute";
import { Toaster } from "@/ui/Toaster";
import { usePassphraseStore } from "@/state/passphraseStore";

export function App(): ReactNode {
  const init = usePassphraseStore((s) => s.init);
  useEffect(() => { void init(); }, [init]);

  return (
    <>
      <Switch>
        <Route path="/" component={ProjectsListRoute} />
        <Route path="/p/:id" component={ProjectRoute} />
        <Route path="/settings" component={SettingsRoute} />
        <Route>
          <NotFound />
        </Route>
      </Switch>
      <Toaster />
    </>
  );
}

function NotFound(): ReactNode {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-mora-fg-muted bg-mora-bg">
      <div className="text-base">Page not found</div>
      <a href="/" className="text-mora-accent hover:underline text-sm">Back to projects</a>
    </div>
  );
}
