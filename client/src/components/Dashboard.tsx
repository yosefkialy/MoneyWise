import { useState } from 'react';
import type { Category, Charge, MonthData } from '../types';
import SummaryHero from './SummaryHero';
import CategoryBreakdown from './CategoryBreakdown';
import InsightsPanel from './InsightsPanel';
import SubsInstallments from './SubsInstallments';
import ChargesExplorer from './ChargesExplorer';
import EditDrawer from './EditDrawer';

interface Props {
  data: MonthData;
  categories: Record<string, Category>;
  loading: boolean;
  onChanged: () => Promise<void>;
}

export default function Dashboard({ data, categories, loading, onChanged }: Props) {
  const [editing, setEditing] = useState<Charge | null>(null);

  return (
    <div className={`space-y-5 transition-opacity ${loading ? 'opacity-50 pointer-events-none' : ''}`}>
      <SummaryHero data={data} onChanged={onChanged} />

      <div className="grid lg:grid-cols-5 gap-5 items-start">
        <div className="lg:col-span-3">
          <CategoryBreakdown data={data} categories={categories} onEditCharge={setEditing} />
        </div>
        <div className="lg:col-span-2 space-y-5">
          <InsightsPanel insights={data.insights} categories={categories} />
          <SubsInstallments data={data} categories={categories} />
        </div>
      </div>

      <ChargesExplorer data={data} categories={categories} onEditCharge={setEditing} />

      {editing && (
        <EditDrawer
          charge={editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await onChanged();
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
