import { Outlet, useSearchParams } from 'react-router';
import { DesktopHeader } from './components/desktop-header';
import { DesktopSidebar } from './components/desktop-sidebar';
import { Footer } from './components/footer';
import { useAuthSession } from '@/providers/auth-provider';
import { getNavigationByRole } from '@/config/navigation-config';

export function DesktopLayout() {
  const { user } = useAuthSession();
  const [searchParams] = useSearchParams();
  const navItems = getNavigationByRole(user?.rol?.codigo);
  // Si el usuario tiene 1 o menos rutas disponibles (ej. INSPECTOR que solo tiene /inspecciones),
  // no se muestra el sidebar para dejar la pantalla 100% limpia y dedicada a su módulo operativo.
  const mostrarSidebar = navItems.length > 1;

  if (searchParams.get('junta') === '1') {
    return <Outlet />;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-cuadra-arena text-app-text print:block print:h-auto print:overflow-visible print:bg-white">
      {mostrarSidebar && (
        <div className="relative z-30 h-full shrink-0 shadow-lg print:hidden">
          <DesktopSidebar />
        </div>
      )}

      <div className="relative z-10 flex min-w-0 max-w-full flex-1 flex-col print:block">
        <DesktopHeader />
        <main className="min-h-0 min-w-0 max-w-full flex-1 overflow-y-auto bg-transparent custom-scrollbar flex flex-col print:block print:overflow-visible">
          <div className="mx-auto w-full max-w-[1680px] min-w-0 flex-1 px-3 py-3 xl:px-5 xl:py-5 2xl:px-6 flex flex-col gap-4 print:max-w-none print:p-0 print:block">
            <Outlet />
          </div>
          <Footer />
        </main>
      </div>
    </div>
  );
}