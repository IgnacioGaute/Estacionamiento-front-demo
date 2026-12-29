'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { getInstallPrompt, setInstallPrompt } from '@/lib/pwa-install';
import { esAppInstalada, esIos } from '@/lib/dispositivo';
import { PasosInstalar } from '@/components/app-instalada/pasos-instalar';

// Chrome/Android disparan este evento y guardan un prompt que se puede activar por código.
// Safari/iOS nunca lo dispara — ahí no existe forma de disparar "Agregar a inicio" desde JS, la
// única opción es explicarle al usuario el gesto manual (Compartir → Agregar a inicio).
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function InstallAppMenuItem() {
  const isMobile = useIsMobile();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [alreadyInstalled, setAlreadyInstalled] = useState(false);

  useEffect(() => {
    setAlreadyInstalled(esAppInstalada());
    const syncPrompt = () => setDeferredPrompt(getInstallPrompt());
    syncPrompt();
    window.addEventListener('parking-install-ready', syncPrompt);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);

    const onInstalled = () => setAlreadyInstalled(true);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('parking-install-ready', syncPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (alreadyInstalled) return null;
  if (!deferredPrompt && !esIos()) return null; // ni prompt nativo ni iOS: no hay nada que ofrecer

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setAlreadyInstalled(true);
      setDeferredPrompt(null);
      setInstallPrompt(null);
      return;
    }
    setShowIosHelp(true);
  };

  return (
    <>
      <DropdownMenuItem
        onSelect={(e) => {
          e.preventDefault();
          handleClick();
        }}
        className="cursor-pointer gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-foreground transition-colors duration-150 hover:bg-white/[0.08] focus:bg-white/[0.08]"
      >
        <Download className="size-3.5 text-muted-foreground" />
        {isMobile ? 'Agregar a pantalla de inicio' : 'Instalar aplicación'}
      </DropdownMenuItem>

      <Dialog open={showIosHelp} onOpenChange={setShowIosHelp}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Agregar a pantalla de inicio</DialogTitle>
            <DialogDescription>
              El navegador no permite hacer esto desde la app — hacelo así:
            </DialogDescription>
          </DialogHeader>
          <PasosInstalar sistema="ios" />
        </DialogContent>
      </Dialog>
    </>
  );
}
