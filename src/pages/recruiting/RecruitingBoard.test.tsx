import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RecruitingBoard } from './RecruitingBoard';

const renderBoard = (advanceLabel: string, editable = true) => renderToStaticMarkup(
  <RecruitingBoard
    targets={[]}
    commitments={[]}
    allocations={{}}
    availablePoints={100}
    recruiting={{
      teamId: 1,
      pointBudget: 100,
      perProspectCap: 25,
      boardLimit: 25,
      boardIds: [],
      commitmentIds: [],
      baseSigningCapacity: 12,
      maximumSigningCapacity: 16,
      remainingBaseSlots: 12,
      remainingMaximumSlots: 16,
      positions: [],
    }}
    meaningfulPursuitPoints={20}
    busy={false}
    editable={editable}
    onSelect={vi.fn()}
    onAllocationChange={vi.fn()}
    onRemove={vi.fn()}
    onOpenMarket={vi.fn()}
    onClear={vi.fn()}
    advanceLabel={advanceLabel}
    advanceDisabled={false}
    onAdvance={vi.fn()}
  />,
);

describe('RecruitingBoard', () => {
  it('keeps the prospect market, commitments and weekly advancement beside the board', () => {
    const markup = renderBoard('Advance Week');

    expect(markup).toContain('Targets (0/25)');
    expect(markup).toContain('Committed (0)');
    expect(markup).toContain('Clear Points');
    expect(markup).toContain('Advance Week');
    expect(markup).toContain('Prospect Market');
  });

  it('replaces the weekly bid controls with Signing Day when recruiting closes', () => {
    const markup = renderBoard('Resolve Signing Day', false);
    expect(markup).toContain('Resolve Signing Day');
    expect(markup).not.toContain('Clear Points');
  });
});
