'use client';

import { useEffect, useRef, useState } from 'react';
import {
  RiAlignCenter,
  RiAlignJustify,
  RiAlignLeft,
  RiAlignRight,
  RiArrowDownSLine,
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiBold,
  RiCheckboxLine,
  RiEmotionLine,
  RiIndentDecrease,
  RiIndentIncrease,
  RiItalic,
  RiListOrdered2,
  RiListUnordered,
  RiSeparator,
  RiStrikethrough,
  RiUnderline,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';
import { ButtonGroup, MENU, MenuOption, PRESSED, ToolButton, pressProps } from './editorUi';

/**
 * The blog editor's formatting toolbar (story 16.3b), on BoardUI buttons: the
 * block type and font size menus, then groups for marks, lists, alignment,
 * indent and history. The same commands, names and tooltips as the old
 * toolbar; each runs on the rich-text editor (`editorRef`, DocumentStyleEditor)
 * on mouse down, so the editor keeps its selection, or on a keyboard press.
 * `state` is the editor's toolbar state (what the selection is: bold, h2…).
 */

const BLOCK_TYPES = [
  { value: 'p', label: 'Paragraph' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
  { value: 'h4', label: 'Heading 4' },
  { value: 'quote', label: 'Quote' },
  { value: 'code', label: 'Code Block' },
];

// Matches the floating toolbar's list, so the two never disagree about what
// sizes exist.
const FONT_SIZES = [12, 14, 16, 18, 20, 24, 32];

/** A toolbar menu: its button and, while open, its options (a listbox of buttons). */
function ToolMenu({ label, name = label, value, open, onToggle, className, menuRef, children }) {
  return (
    <div className="relative shrink-0" ref={menuRef}>
      <Button
        variant="secondary"
        size="small"
        trailingIcon={RiArrowDownSLine}
        title={label}
        aria-label={name}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cx('justify-between', open && PRESSED, className)}
        {...pressProps(onToggle)}
      >
        {value}
      </Button>
      {open ? (
        <div role="listbox" aria-label={label} className={cx(MENU, 'absolute left-0 top-full z-30 mt-1')}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

export default function BlogToolbar({ editorRef, state }) {
  const [blockOpen, setBlockOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const blockRef = useRef(null);
  const sizeRef = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (blockRef.current && !blockRef.current.contains(e.target)) setBlockOpen(false);
      if (sizeRef.current && !sizeRef.current.contains(e.target)) setSizeOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const ed = () => editorRef.current;
  /** Focus the editor, then run a command on its selection. */
  const run = (fn) => { ed()?.focus?.(); fn(ed()); };
  const exec = (command, value) => run((e) => e?.runWithSelection?.(() => document.execCommand(command, false, value)));
  const size = state.fontSize ? parseInt(state.fontSize, 10) : 16;

  return (
    // Mouse down anywhere on the toolbar first keeps the editor's selection (as before).
    <div className="flex min-w-0 items-center gap-2" onMouseDownCapture={() => ed()?.saveSelection?.()}>
      <ToolMenu
        label="Block type — paragraph, heading, quote, or code"
        value={(BLOCK_TYPES.find((o) => o.value === state.blockType) || BLOCK_TYPES[0]).label}
        open={blockOpen}
        menuRef={blockRef}
        className="min-w-[120px]"
        onToggle={() => {
          ed()?.saveSelection?.();
          setSizeOpen(false);
          setBlockOpen((o) => !o);
        }}
      >
        {BLOCK_TYPES.map((o) => (
          <MenuOption
            key={o.value}
            title={o.label}
            aria-label={o.label}
            selected={state.blockType === o.value}
            onChoose={() => {
              setBlockOpen(false);
              // Save the selection right before setBlockType, before any re-render.
              ed()?.saveSelection?.();
              ed()?.setBlockType?.(o.value);
              ed()?.focus?.();
            }}
          >
            {o.label}
          </MenuOption>
        ))}
      </ToolMenu>
      <ToolMenu
        label="Font size"
        // The name holds the size it shows (axe: label-content-name-mismatch).
        name={`Font size ${size}`}
        value={size}
        open={sizeOpen}
        menuRef={sizeRef}
        className="min-w-[72px]"
        onToggle={() => {
          ed()?.saveSelection?.();
          setBlockOpen(false);
          setSizeOpen((o) => !o);
        }}
      >
        {FONT_SIZES.map((px) => (
          <MenuOption
            key={px}
            title={`${px}px`}
            aria-label={`${px} pixels`}
            selected={parseInt(state.fontSize, 10) === px}
            onChoose={() => {
              setSizeOpen(false);
              ed()?.saveSelection?.();
              ed()?.applyFontSize?.(px);
              ed()?.focus?.();
            }}
          >
            {px}
          </MenuOption>
        ))}
      </ToolMenu>

      {/* The groups scroll sideways inside the bar on a narrow screen (the menus stay outside, so they open unclipped). */}
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5">
        <ButtonGroup aria-label="Text style">
          <ToolButton icon={RiBold} label="Bold" active={Boolean(state.bold)} onPress={() => run((e) => e?.formatText?.('bold'))} />
          <ToolButton icon={RiItalic} label="Italic" active={Boolean(state.italic)} onPress={() => run((e) => e?.formatText?.('italic'))} />
          <ToolButton icon={RiUnderline} label="Underline" active={Boolean(state.underline)} onPress={() => run((e) => e?.formatText?.('underline'))} />
          <ToolButton icon={RiStrikethrough} label="Strikethrough" active={Boolean(state.strike)} onPress={() => run((e) => e?.formatText?.('strikeThrough'))} />
        </ButtonGroup>
        <ButtonGroup aria-label="Lists">
          <ToolButton icon={RiListUnordered} label="Bullet list" active={state.listType === 'ul'} onPress={() => exec('insertUnorderedList')} />
          <ToolButton icon={RiListOrdered2} label="Numbered list" active={state.listType === 'ol'} onPress={() => exec('insertOrderedList')} />
          <ToolButton icon={RiCheckboxLine} label="Checklist" onPress={() => run((e) => e?.insertChecklist?.())} />
        </ButtonGroup>
        <ButtonGroup aria-label="Alignment">
          <ToolButton icon={RiAlignLeft} label="Align left" active={state.alignment === 'left'} onPress={() => run((e) => e?.setAlignment?.('left'))} />
          <ToolButton icon={RiAlignCenter} label="Align center" active={state.alignment === 'center'} onPress={() => run((e) => e?.setAlignment?.('center'))} />
          <ToolButton icon={RiAlignRight} label="Align right" active={state.alignment === 'right'} onPress={() => run((e) => e?.setAlignment?.('right'))} />
          <ToolButton icon={RiAlignJustify} label="Justify" active={!state.alignment || state.alignment === 'justify'} onPress={() => run((e) => e?.setAlignment?.('justify'))} />
        </ButtonGroup>
        <ButtonGroup aria-label="Indent">
          <ToolButton icon={RiIndentDecrease} label="Decrease indent" onPress={() => exec('outdent')} />
          <ToolButton icon={RiIndentIncrease} label="Increase indent" onPress={() => exec('indent')} />
        </ButtonGroup>
        <ButtonGroup aria-label="History and inserts">
          <ToolButton icon={RiArrowGoBackLine} label="Undo" onPress={() => ed()?.undo?.()} />
          <ToolButton icon={RiArrowGoForwardLine} label="Redo" onPress={() => ed()?.redo?.()} />
          <ToolButton icon={RiSeparator} label="Horizontal divider" onPress={() => run((e) => e?.insertDivider?.())} />
          <ToolButton icon={RiEmotionLine} label="Insert emoji" onPress={() => exec('insertText', '😊')} />
        </ButtonGroup>
      </div>
    </div>
  );
}
