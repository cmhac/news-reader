import { act } from '@testing-library/react';
import { Route } from 'react-router-dom';
import type { AdminApi } from '../src/data/adminApi';
import type { CatalogueApi } from '../src/data/catalogueApi';
import { demoAdminApi } from '../src/data/demoAdmin';
import { demoCatalogueApi } from '../src/data/demoCatalogue';
import { Admin } from '../src/pages/Admin';
import { RequireAdmin } from '../src/shell/RequireAdmin';
import { NOW, reader, renderAt } from './app';

export const adminRoutes = (
  <>
    <Route
      path="/admin/*"
      element={
        <RequireAdmin>
          <Admin />
        </RequireAdmin>
      }
    />
    <Route path="/feed" element={<p>Feed</p>} />
  </>
);

/** The admin section at `path`, as the owner by default, with sample data dated around now. */
export function openAdmin(
  path = '/admin',
  over: {
    owner?: boolean;
    admin?: boolean;
    api?: Partial<AdminApi>;
    trending?: boolean;
    catalogue?: Partial<CatalogueApi>;
  } = {},
) {
  const owner = over.owner ?? true;
  const admin = over.admin ?? true;
  const adminApi = { ...demoAdminApi(new Date(), admin, owner, over.trending), ...over.api };
  return renderAt({
    path,
    routes: adminRoutes,
    admin,
    owner,
    adminApi,
    catalogue: { ...demoCatalogueApi(NOW, new Set()), ...over.catalogue },
    reader: reader(),
  });
}

export const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
