import { describe, it, expect } from 'bun:test';
import {
  NAVIGATION_CONFIG,
  getNavigationByRole,
  getRouteTitle,
} from '../src/config/navigation-config';
import { ROUTES } from '../src/app/router/route-paths';

describe('Módulo DATOS G — Navegación, Orden de Menú y Rutas Frontend', () => {
  it('1. Respeta exactamente el orden: Inicio -> Captura -> Registro -> DATOS G | (separador) | Defectos -> Departamentos -> Usuarios -> Configuración', () => {
    const ids = NAVIGATION_CONFIG.map((item) => item.id);
    expect(ids).toEqual([
      'inicio',
      'inspecciones',
      'registro',
      'datos-g',
      'divider-catalogos',
      'defectos',
      'departamentos',
      'usuarios',
      'sistema',
    ]);
  });

  it('2. Expone DATOS G en /datos-g separado de /proyeccion', () => {
    expect(ROUTES.DATOS_G).toBe('/datos-g');
    expect(ROUTES.PROYECCION).toBe('/proyeccion');
    expect(getRouteTitle('/datos-g')).toBe('Datos G • Indicadores Semanales');
  });

  it('3. Muestra DATOS G exclusivamente para SUPER_ADMIN y lo oculta para ADMIN, COORD, VISUALIZADOR e INSPECTOR', () => {
    const rutasSuperAdmin = getNavigationByRole('SUPER_ADMIN').map((i) => i.route);
    expect(rutasSuperAdmin).toContain('/datos-g');

    for (const rol of ['ADMIN', 'COORD', 'VISUALIZADOR', 'INSPECTOR']) {
      const rutas = getNavigationByRole(rol).map((i) => i.route);
      expect(rutas).not.toContain('/datos-g');
    }
  });
});
