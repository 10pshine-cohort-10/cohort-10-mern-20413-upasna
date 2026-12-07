
import { useEffect, useState } from 'react';

import {
    useEditor,
    useEditorState,
    EditorContent
} from '@tiptap/react';

import StarterKit from '@tiptap/starter-kit';

import {
    Bold,
    Italic,
    Strikethrough,
    Heading1,
    Heading2,
    List,
    ListOrdered,
    Quote,
    Undo2,
    Redo2
} from 'lucide-react';

import {
    getNoteHtml,
    encodeNoteHtml,
    sanitizeHtml
} from '../utils/noteContent';

import '../styles/editor.css';

interface RichTextEditorProps {
    initialContent: string;
    onChange: (content: string) => void;
    disabled?: boolean;
}

const extensions = [
    StarterKit.configure({
        heading: {
            levels: [1, 2, 3]
        },
        link: false
    })
];

export function RichTextEditor({
    initialContent,
    onChange,
    disabled = false
}: RichTextEditorProps) {

    const [initialHtml] = useState(
        () => getNoteHtml(initialContent)
    );

    const editor = useEditor({
        extensions,
        content: initialHtml,
        parseOptions: { preserveWhitespace: 'full' },
        editable: !disabled,

        editorProps: {
            attributes: {
                class: 'rich-text-content',
                id: 'note-content',
                role: 'textbox',
                'aria-label': 'Note content',
                'aria-multiline': 'true'
            },
            transformPastedHTML: sanitizeHtml
        },

        onUpdate: ({ editor }) => {
            onChange(
                editor.isEmpty
                    ? ''
                    : encodeNoteHtml(editor.getHTML())
            );
        }
    });

    useEffect(() => {
        editor?.setEditable(!disabled, false);
    }, [editor, disabled]);

    const editorState = useEditorState({
        editor,
        selector: ({ editor }) => ({
            bold: editor?.isActive('bold') ?? false,
            italic: editor?.isActive('italic') ?? false,
            strike: editor?.isActive('strike') ?? false,

            heading1: editor?.isActive(
                'heading', { level: 1 }
            ) ?? false,

            heading2: editor?.isActive(
                'heading', { level: 2 }
            ) ?? false,

            bulletList:
                editor?.isActive('bulletList') ?? false,

            orderedList:
                editor?.isActive('orderedList') ?? false,

            blockquote:
                editor?.isActive('blockquote') ?? false,

            canUndo: editor?.can().undo() ?? false,
            canRedo: editor?.can().redo() ?? false
        })
    });

    if (!editor) {
        return <p>Loading editor...</p>;
    }

    const tools = [
        {
            label: 'Bold',
            Icon: Bold,
            active: editorState?.bold,
            action: () =>
                editor.chain().focus().toggleBold().run()
        },
        {
            label: 'Italic',
            Icon: Italic,
            active: editorState?.italic,
            action: () =>
                editor.chain().focus().toggleItalic().run()
        },
        {
            label: 'Strikethrough',
            Icon: Strikethrough,
            active: editorState?.strike,
            action: () =>
                editor.chain().focus().toggleStrike().run()
        },
        {
            label: 'Heading 1',
            Icon: Heading1,
            active: editorState?.heading1,
            action: () =>
                editor.chain().focus()
                    .toggleHeading({ level: 1 }).run()
        },
        {
            label: 'Heading 2',
            Icon: Heading2,
            active: editorState?.heading2,
            action: () =>
                editor.chain().focus()
                    .toggleHeading({ level: 2 }).run()
        },
        {
            label: 'Bullet list',
            Icon: List,
            active: editorState?.bulletList,
            action: () =>
                editor.chain().focus().toggleBulletList().run()
        },
        {
            label: 'Numbered list',
            Icon: ListOrdered,
            active: editorState?.orderedList,
            action: () =>
                editor.chain().focus().toggleOrderedList().run()
        },
        {
            label: 'Blockquote',
            Icon: Quote,
            active: editorState?.blockquote,
            action: () =>
                editor.chain().focus().toggleBlockquote().run()
        }
    ];

    return (
        <div className="rich-text-editor">

            <div
                className="editor-toolbar"
                role="group"
                aria-label="Text formatting"
            >

                {tools.map(({ label, Icon, active, action }) => (
                    <button
                        key={label}
                        type="button"
                        title={label}
                        aria-label={label}
                        aria-pressed={active ?? false}
                        className={
                            active
                                ? 'editor-button active'
                                : 'editor-button'
                        }
                        onClick={action}
                        disabled={disabled}
                    >
                        <Icon size={18} />
                    </button>
                ))}

                <span className="toolbar-divider" />

                <button
                    type="button"
                    className="editor-button"
                    title="Undo"
                    aria-label="Undo"
                    onClick={() =>
                        editor.chain().focus().undo().run()
                    }
                    disabled={
                        disabled || !editorState?.canUndo
                    }
                >
                    <Undo2 size={18} />
                </button>

                <button
                    type="button"
                    className="editor-button"
                    title="Redo"
                    aria-label="Redo"
                    onClick={() =>
                        editor.chain().focus().redo().run()
                    }
                    disabled={
                        disabled || !editorState?.canRedo
                    }
                >
                    <Redo2 size={18} />
                </button>

            </div>

            <EditorContent editor={editor} />

        </div>
    );
}
