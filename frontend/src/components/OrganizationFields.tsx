import { useId } from 'react';

interface OrganizationFieldsProps {
    category: string;
    tags: string;
    categories: string[];
    onCategoryChange: (value: string) => void;
    onTagsChange: (value: string) => void;
    disabled: boolean;
}

export function OrganizationFields({ category, tags, categories, onCategoryChange, onTagsChange, disabled }: OrganizationFieldsProps) {
    const id = useId();
    return (
        <>
            <div className="note-form-group">
                <label htmlFor={`${id}-category`}>Category (optional)</label>
                <input id={`${id}-category`} list={`${id}-categories`} value={category}
                    onChange={event => onCategoryChange(event.target.value)} disabled={disabled}
                    placeholder="Choose or type a category" />
                <datalist id={`${id}-categories`}>
                    {categories.map(value => <option key={value} value={value} />)}
                </datalist>
            </div>
            <div className="note-form-group">
                <label htmlFor={`${id}-tags`}>Tags (optional, one per line)</label>
                <textarea id={`${id}-tags`} className="organization-tags-input" rows={3} value={tags}
                    onChange={event => onTagsChange(event.target.value)} disabled={disabled}
                    placeholder="Research" />
                <small>Up to 10 tags, 40 characters each.</small>
            </div>
        </>
    );
}
