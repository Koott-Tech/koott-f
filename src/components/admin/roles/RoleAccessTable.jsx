'use client';

import { RiCheckDoubleLine, RiCheckLine, RiEditLine, RiSubtractLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { ACCESS_LABEL, accessOf } from './rolesFormat';

const MARK = {
  all: { icon: RiCheckDoubleLine, className: 'text-text-primary' },
  change: { icon: RiCheckDoubleLine, className: 'text-text-primary' },
  view: { icon: RiCheckLine, className: 'text-text-primary' },
  changeOnly: { icon: RiEditLine, className: 'text-text-primary' },
  none: { icon: RiSubtractLine, className: 'text-text-tertiary' },
};

function Mark({ access }) {
  const { icon: Icon, className } = MARK[access];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="text-caption-1-regular">{access === 'none' ? <span className="sr-only">{ACCESS_LABEL.none}</span> : ACCESS_LABEL[access]}</span>
    </span>
  );
}

/**
 * RoleAccessTable: what each staff role can open (read-only), from
 * GET /superadmin/roles. One row per /api/admin area, one column per role,
 * plus each role's dashboard. Admin and superadmin pass the whole /api/admin
 * gate, so their columns read "View and change" everywhere.
 */
export default function RoleAccessTable({ data, isLoading, error, onRetry }) {
  const roles = data?.roles ?? [];
  const areas = data?.areas ?? [];

  let body;
  if (isLoading && !data) {
    body = (
      <div role="status" aria-label="Loading role access" className="p-4">
        <SkeletonText lines={4} />
      </div>
    );
  } else if (error && !data) {
    body = (
      <div role="alert" className="flex flex-wrap items-center gap-3 p-4">
        <p className="text-body-regular text-text-secondary">Couldn’t load what each role can open{error.message ? `: ${error.message}` : '.'}</p>
        <Button variant="secondary" size="small" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <table className="bui-table" aria-label="What each role can open">
          <thead>
            <tr>
              <th scope="col" className="min-w-44">
                Area
              </th>
              {roles.map((r) => (
                <th key={r.role} scope="col" className="min-w-36">
                  {r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="text-start text-body-medium text-text-primary">
                Dashboard
              </th>
              {roles.map((r) => (
                <td key={r.role}>
                  {r.dashboard ? <code className="font-mono text-caption-1-regular text-text-secondary">{r.dashboard}</code> : <Mark access="none" />}
                </td>
              ))}
            </tr>
            {areas.map((area) => (
              <tr key={area}>
                <th scope="row" className="text-start text-body-regular text-text-primary">
                  {area}
                </th>
                {roles.map((r) => (
                  <td key={r.role}>
                    <Mark access={accessOf(r, area)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section aria-labelledby="role-access-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="role-access-title" className="text-title-3-semibold text-text-primary">
          What each role can open
        </h2>
        <p className="text-body-regular text-text-secondary">Read only. Roles are fixed per role; nobody gets their own set of permissions.</p>
      </div>
      <div className="w-full overflow-hidden rounded-2xl border border-border-table bg-background-primary-default">{body}</div>
      <p className="text-caption-1-regular text-text-secondary">
        This covers the admin API (<code className="font-mono">/api/admin</code>) only. Each role’s own dashboard and other areas (Tasks, HR’s People,
        Finance) have their own checks, which aren’t shown here. Admin and Superadmin reach every admin area.
      </p>
    </section>
  );
}
