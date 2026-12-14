
import { MdFilterList,} from 'react-icons/md';
import ScrollRow from '../../../components/ScrollRow';
import {FILTERS} from '../constant/history'


export default function FilterBar({ active, onChange }) {
  return (
    <div className="mb-6"><ScrollRow className="gap-2" label="History filters" activeKey={active}>
      <MdFilterList className="text-[#47464a] text-lg flex-shrink-0" />
      {FILTERS.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={active === f}
          onClick={() => onChange(f)}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            active === f
              ? 'bg-[#1b6b51] text-white shadow-sm'
              : 'bg-white border border-[#c8c5ca] text-[#47464a] hover:border-[#1b6b51]/40'
          }`}
        >
          {f}
        </button>
      ))}
    </ScrollRow></div>
  );
}
