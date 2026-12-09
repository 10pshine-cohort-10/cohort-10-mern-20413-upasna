import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        {
                            name: 'react-vendor',
                            test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
                        },
                        {
                            name: 'rich-text-editor',
                            test: /node_modules[\\/](?:@tiptap[\\/]|prosemirror-)/,
                        },
                    ],
                },
            },
        },
    },
  plugins: [react()],
})
