import { Button, Dialog, DialogContent, DialogTitle, DialogActions, IconButton, DialogContentText, Tooltip } from '@material-ui/core';
import { useSelector, useDispatch } from 'react-redux';
import DeleteOutlineIcon from '@material-ui/icons/DeleteOutline';
import CloseIcon from '@material-ui/icons/Close';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import CharacterCount from '@tiptap/extension-character-count';
import { useState, useEffect } from 'react';
import { message } from 'antd';
import { copen, reclose, savereview } from '../actions';
import useDB from '../hooks/useDB';
import { reviewToHtml } from '../lib/reviewFormat';

const MAX_CHARS = 2000;

const TOOLBAR = [
  { label: 'B', title: 'Bold', run: (c) => c.toggleBold(), active: (e) => e.isActive('bold'), style: { fontWeight: 'bold' } },
  { label: 'I', title: 'Italic', run: (c) => c.toggleItalic(), active: (e) => e.isActive('italic'), style: { fontStyle: 'italic' } },
  { label: 'U', title: 'Underline', run: (c) => c.toggleUnderline(), active: (e) => e.isActive('underline'), style: { textDecoration: 'underline' } },
  ...[1, 2, 3].map((level) => ({
    label: `H${level}`, title: `Heading ${level}`,
    run: (c) => c.toggleHeading({ level }), active: (e) => e.isActive('heading', { level }),
  })),
  { label: '•', title: 'Bulleted list', run: (c) => c.toggleBulletList(), active: (e) => e.isActive('bulletList') },
  { label: '1.', title: 'Numbered list', run: (c) => c.toggleOrderedList(), active: (e) => e.isActive('orderedList') },
  ...['left', 'center', 'right'].map((align) => ({
    label: align[0].toUpperCase() + align.slice(1), title: `Align ${align}`,
    run: (c) => c.setTextAlign(align), active: (e) => e.isActive({ textAlign: align }),
  })),
  { label: '↶', title: 'Undo', run: (c) => c.undo(), active: () => false },
  { label: '↷', title: 'Redo', run: (c) => c.redo(), active: () => false },
];

const toStored = (editor) => (editor.isEmpty ? '' : editor.getHTML());

const Revieweditor = ({ review, setreview }) => {
  const dispatch = useDispatch();
  const modal = useSelector((state) => state.revieweditorModal);
  const confirmModal = useSelector((state) => state.confirmModal);
  const book = useSelector((state) => state.currentBook);
  const { updatereviewDB } = useDB();
  const [savedContent, setsavedContent] = useState('');
  const [saved, setsaved] = useState(true);
  const [deleting, setdeleting] = useState(false);
  const [confirmOpen, setconfirmOpen] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      CharacterCount.configure({ limit: MAX_CHARS }),
    ],
    editorProps: { attributes: { 'aria-label': 'Review', class: 'review-editor' } },
  });

  useEffect(() => {
    if (!editor) return undefined;
    const onUpdate = () => setsaved(toStored(editor) === savedContent);
    editor.on('update', onUpdate);
    return () => editor.off('update', onUpdate);
  }, [editor, savedContent]);

  useEffect(() => {
    if (modal && editor) {
      editor.commands.setContent(reviewToHtml(review), false);
      setsavedContent(toStored(editor));
      setsaved(true);
      editor.commands.focus('end');
    }
  }, [modal, editor]);

  useEffect(() => {
    if (deleting && confirmModal.title === 'review deleted') {
      setreview('');
      setdeleting(false);
    }
  }, [confirmModal]);

  const handleClose = () => {
    if (saved) dispatch(reclose());
    else setconfirmOpen(true);
  };

  const handleDelete = () => {
    dispatch(copen('delete this review'));
    setdeleting(true);
  };

  const handleSave = async () => {
    const content = toStored(editor);
    setreview(content);
    setsavedContent(content);
    dispatch(savereview({ id: book.id, review: content }));
    const { status } = await updatereviewDB({ id: book.id, review: content });
    if (status >= 300) {
      message.error('review is not saved due to technical issues');
    } else {
      setsaved(true);
    }
  };

  return (
    <div>
      <Dialog open={modal} onClose={handleClose} maxWidth="md">
        <DialogActions style={{ paddingBottom: '0px' }}>
          <Tooltip title="delete">
            <IconButton onClick={handleDelete} style={{ height: '35px', width: '35px', margin: '0px 10px', color: 'rgb(156, 50, 50)' }}><DeleteOutlineIcon /></IconButton>
          </Tooltip>
          <DialogTitle style={{ textAlign: 'center', width: '395px' }}>Review Editor</DialogTitle>
          <Button disabled={saved} onClick={handleSave} size="small" color="primary" variant="contained">Save</Button>
          <Tooltip title="close">
            <IconButton onClick={handleClose} style={{ height: '35px', width: '35px', margin: '0px 10px' }}><CloseIcon /></IconButton>
          </Tooltip>
        </DialogActions>
        <DialogContent style={{ width: '605px', paddingTop: '0px' }}>
          <div role="toolbar" aria-label="Formatting" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '6px 0', borderBottom: '1px solid #ddd' }}>
            {editor && TOOLBAR.map((item) => (
              <Button
                key={item.title}
                title={item.title}
                aria-label={item.title}
                aria-pressed={item.active(editor)}
                size="small"
                variant={item.active(editor) ? 'contained' : 'outlined'}
                color="primary"
                style={{ minWidth: '34px', padding: '2px 6px', textTransform: 'none', ...item.style }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => item.run(editor.chain().focus()).run()}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <div style={{ height: '560px', width: '560px', overflowY: 'auto', textAlign: 'left' }} onClick={() => editor && editor.commands.focus()}>
            <EditorContent editor={editor} />
          </div>
          {editor && (
            <p style={{ textAlign: 'right', color: 'grey', fontSize: '12px', margin: 0 }}>
              {editor.storage.characterCount.characters()} / {MAX_CHARS}
            </p>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={confirmOpen}>
        <DialogTitle>Do you want to save the changes you made?</DialogTitle>
        <DialogContent>
          <DialogContentText>The changes will be lost if you don't save them.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => { setconfirmOpen(false); dispatch(reclose()); }} color="primary" variant="outlined" style={{ marginRight: '60px' }}>Don't save</Button>
          <Button size="small" onClick={() => setconfirmOpen(false)} color="primary">Cancel</Button>
          <Button size="small" onClick={() => { handleSave(); setconfirmOpen(false); dispatch(reclose()); }} color="primary" variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default Revieweditor;
