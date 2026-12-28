import { useCallback, useState } from "react";

import { AppFooter, type AppFooterProps } from "./AppFooter";
import { AppHeader, type AppHeaderProps, type Page } from "./AppHeader";
import { ConfigFileModal } from "./config-file/ConfigFileModal";
import { useConfigFile } from "./config-file/useConfigFile";
import { DiagnosticsPage } from "./diagnostics/DiagnosticsPage";
import { useDiagSubsystem } from "./diagnostics/useDiagnostics";
import Keyboard from "./keyboard/Keyboard";
import { SettingsPage } from "./settings/SettingsPage";
import { useSettings } from "./settings/useSettings";

export type WorkspaceProps = AppFooterProps &
  Omit<
    AppHeaderProps,
    | "page"
    | "pages"
    | "onPageChange"
    | "settingsUnsaved"
    | "onExport"
    | "onImport"
  >;

// Everything below the modals: the keymap and, for a keyboard that has them,
// the settings and the diagnostics. Save and Discard are for the first two.
export const Workspace = ({
  onSave,
  onDiscard,
  onShowAbout,
  onShowLicenseNotice,
  ...header
}: WorkspaceProps) => {
  const settings = useSettings();
  const { save: saveSettings, discard: discardSettings } = settings;
  const configFile = useConfigFile(settings, header.connectedDeviceLabel ?? "");
  const [chosen, setChosen] = useState<Page>("keymap");
  const diag = useDiagSubsystem();
  const pages: Page[] = [
    "keymap",
    ...(settings.available ? (["settings"] as const) : []),
    ...(diag ? (["diagnostics"] as const) : []),
  ];
  const page = pages.includes(chosen) ? chosen : "keymap";

  const save = useCallback(async () => {
    await onSave?.();
    if (!(await saveSettings())) {
      console.error("Failed to save the settings");
    }
  }, [onSave, saveSettings]);

  const discard = useCallback(async () => {
    if (!(await discardSettings())) {
      console.error("Failed to discard the settings' changes");
    }
    await onDiscard?.();
  }, [onDiscard, discardSettings]);

  return (
    <div className="bg-base-100 text-base-content h-full max-h-[100vh] w-full max-w-[100vw] inline-grid grid-cols-[auto] grid-rows-[auto_1fr_auto] overflow-hidden">
      <AppHeader
        {...header}
        onSave={save}
        onDiscard={discard}
        page={page}
        pages={pages}
        onPageChange={setChosen}
        settingsUnsaved={settings.unsaved}
        onExport={configFile.exportFile}
        onImport={configFile.importFile}
      />
      <ConfigFileModal
        state={configFile.state}
        onImport={configFile.importReviewed}
        onClose={configFile.close}
      />
      {/* Hidden, not unmounted: Undo changes its state */}
      <div className={page === "keymap" ? "grid min-h-0 min-w-0" : "hidden"}>
        <Keyboard />
      </div>
      {page === "settings" && (
        <SettingsPage groups={settings.groups} onSet={settings.set} />
      )}
      {page === "diagnostics" && diag && <DiagnosticsPage subsystem={diag} />}
      <AppFooter
        onShowAbout={onShowAbout}
        onShowLicenseNotice={onShowLicenseNotice}
      />
    </div>
  );
};
