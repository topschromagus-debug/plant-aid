import { useState } from 'react';
import { MdAutoAwesome, MdSend } from 'react-icons/md';
import { askAboutPlant, ASK_EXAMPLES } from '../../../service/askPlant';

// "Ask PlantAid" – free question about this plant, answered by the
// AI Assist (Gemini) using the plant's care guide.
export default function AskPlantAid({ masterPlant, plantName, presetQuestion = '', examples = ASK_EXAMPLES }) {
  const [question, setQuestion] = useState(presetQuestion);
  const [answer,   setAnswer]   = useState(null);
  const [asked,    setAsked]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);

  const plant = { ...(masterPlant ?? {}), name: masterPlant?.name || plantName };

  const ask = async (q) => {
    const text = (q ?? question).trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);
    setAnswer(null);
    setAsked(text);
    try {
      setAnswer(await askAboutPlant(text, plant));
      setQuestion('');
    } catch (err) {
      setError(err?.message || 'Could not get an answer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#c8c5ca] rounded-md p-5 space-y-3">
      <div className="flex items-center gap-2">
        <MdAutoAwesome className="text-[#1b6b51]" />
        <p className="text-xs font-bold text-[#47464a] uppercase tracking-widest">
          Ask PlantAid about {plant.name || 'this plant'}
        </p>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); ask(); }}
        className="flex gap-2"
      >
        <input
          className="flex-1 min-w-0 bg-[#fbf8ff] border border-[#c8c5ca] rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-[#1b6b51] text-[#1a1b22]"
          placeholder="e.g. Pwede ko bang diligan ng hugas bigas?"
          value={question}
          maxLength={300}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="flex items-center gap-1.5 bg-[#1a1b22] text-[#fbf8ff] px-4 rounded-sm text-xs font-bold uppercase tracking-widest hover:bg-[#1b6b51] disabled:opacity-50 transition-colors"
        >
          {loading
            ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <><MdSend className="text-sm" /> Ask</>}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => ask(ex)}
            disabled={loading}
            className="rounded-full border border-[#c8c5ca] px-3 py-1 text-[11px] text-[#47464a] hover:border-[#1b6b51] hover:text-[#1b6b51] disabled:opacity-50"
          >
            {ex}
          </button>
        ))}
      </div>

      {error && <p className="text-xs text-[#ef4444]">{error}</p>}

      {answer && (
        <div className="rounded-sm border border-[#1b6b51]/20 bg-[#1b6b51]/5 p-4 space-y-1.5">
          <p className="text-[11px] font-semibold text-[#47464a]">“{asked}”</p>
          <p className="text-sm leading-relaxed text-[#1a1b22] whitespace-pre-line">{answer}</p>
          <p className="text-[10px] text-[#47464a]">This answer is from AI. If your plant is very sick, ask a plant shop or plant expert.</p>
        </div>
      )}
    </div>
  );
}
