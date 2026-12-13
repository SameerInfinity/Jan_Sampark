import { useUrlFilters, useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { PageHeader, Tabs } from '@/components/ui';
import { OfficeForm } from './OfficeForm';
import { CategoriesPanel, DepartmentsPanel, LocalitiesPanel } from './Masters';

type Tab = 'office' | 'categories' | 'departments' | 'localities';

const TITLES: Record<Tab, string> = {
  office: 'Office details',
  categories: 'Complaint categories',
  departments: 'Departments',
  localities: 'Villages and wards',
};

export default function Settings() {
  const { values: f, set } = useUrlFilters({ tab: 'office' });
  const tab = (f.tab in TITLES ? f.tab : 'office') as Tab;
  usePage({ label: 'Office' }, { label: 'Settings', to: '/settings' }, { label: TITLES[tab] });
  const meta = useMeta();
  const count = (n?: number) => (meta.data ? n : undefined);

  return (
    <>
      <PageHeader
        title="Settings"
        description="The office details printed on reports and certificates, and the lists citizens choose from in the app."
      />
      <Tabs<Tab>
        className="mb-6 px-0!"
        value={tab}
        onChange={(t) => set({ tab: t })}
        items={[
          { value: 'office', label: TITLES.office },
          { value: 'categories', label: TITLES.categories, count: count(meta.data?.categories.length) },
          { value: 'departments', label: TITLES.departments, count: count(meta.data?.departments.length) },
          { value: 'localities', label: TITLES.localities, count: count(meta.data?.localities.length) },
        ]}
      />
      {tab === 'office' && <OfficeForm />}
      {tab === 'categories' && <CategoriesPanel />}
      {tab === 'departments' && <DepartmentsPanel />}
      {tab === 'localities' && <LocalitiesPanel />}
    </>
  );
}
