import { listVaultFiles, deleteDriveFile } from "../google-drive";
import { getAccessToken } from "../google-oauth";
import { settingsDb } from "../database";

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";

/**
 * AI Tool: List Vault Files
 */
export const listVaultSchema = {
    name: "list_vault_files",
    description: "List all files in the Kompanion Vault (AI-managed folder in Google Drive). Returns file names, types, and IDs.",
    parameters: {
        type: "object",
        properties: {},
    },
};

export async function executeListVault(args: any): Promise<string> {
    try {
        const files = await listVaultFiles();
        if (files.length === 0) return "Your Kompanion Vault is currently empty.";

        let result = `📁 **Kompanion Vault** (${files.length} files)\n\n`;
        files.forEach((f, i) => {
            result += `${i + 1}. **${f.name}**\n`;
            result += `   - Type: ${f.mimeType}\n`;
            result += `   - ID: \`${f.id}\`\n`;
            if (f.webViewLink) {
                result += `   - [View in Drive](${f.webViewLink})\n`;
            }
            result += `\n`;
        });
        return result;
    } catch (error: any) {
        return `❌ Error listing vault files: ${error.message || error}`;
    }
}

/**
 * AI Tool: Read Vault File  
 * Simplified approach - gets file info from list, then downloads content directly
 */
export const readVaultFileSchema = {
    name: "read_vault_file",
    description: "Read the contents of a file from the Kompanion Vault. Works with text files. For PDFs and other files, provides a view link.",
    parameters: {
        type: "object",
        properties: {
            fileId: {
                type: "string",
                description: "The ID of the file to read. Use list_vault_files first to get file IDs."
            },
        },
        required: ["fileId"],
    },
};

export async function executeReadVaultFile(args: { fileId: string }): Promise<string> {
    console.log(`[Drive Function] ▶️ executeReadVaultFile called with: ${args.fileId}`);

    if (!args.fileId || args.fileId.trim() === '') {
        return "❌ ERROR: No file ID provided. Use list_vault_files first to get file IDs.";
    }

    const cleanFileId = args.fileId.trim().replace(/['"]/g, '');

    try {
        // First, get file info from the vault list (we know this works!)
        const files = await listVaultFiles();
        const file = files.find(f => f.id === cleanFileId);

        if (!file) {
            return `❌ File not found in vault. Make sure the file ID is correct.\n\nTry using list_vault_files to get the current file IDs.`;
        }

        console.log(`[Drive Function] Found file: ${file.name} (${file.mimeType})`);

        const accessToken = await getAccessToken();
        if (!accessToken) {
            return `❌ Not authenticated. Please connect Google in Settings.`;
        }

        // For PDFs, try to use Gemini to analyze
        if (file.mimeType === "application/pdf") {
            console.log(`[Drive] Downloading PDF: ${file.name}`);

            const downloadResponse = await fetch(
                `${DRIVE_API_BASE}/files/${cleanFileId}?alt=media`,
                { headers: { Authorization: `Bearer ${accessToken}` } }
            );

            if (!downloadResponse.ok) {
                const viewLink = file.webViewLink || `https://drive.google.com/file/d/${cleanFileId}/view`;
                return `## 📄 ${file.name}\n\nCould not download PDF for analysis.\n\n**View in Drive:** ${viewLink}`;
            }

            const arrayBuffer = await downloadResponse.arrayBuffer();
            const bytes = new Uint8Array(arrayBuffer);
            let binary = '';
            for (let i = 0; i < bytes.length; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            const base64 = btoa(binary);

            // Try Gemini analysis
            const geminiKey = settingsDb.get("gemini_api_key");
            if (geminiKey) {
                try {
                    const analysisResponse = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${geminiKey}`,
                        {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                contents: [{
                                    parts: [
                                        { text: `Analyze this PDF "${file.name}" and summarize its contents comprehensively.` },
                                        { inline_data: { mime_type: "application/pdf", data: base64 } }
                                    ]
                                }]
                            })
                        }
                    );

                    if (analysisResponse.ok) {
                        const data = await analysisResponse.json();
                        const analysisText = data.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (analysisText) {
                            return `## 📄 ${file.name}\n\n${analysisText}`;
                        }
                    }
                } catch (e) {
                    console.error("[Drive] Gemini analysis failed:", e);
                }
            }

            const viewLink = file.webViewLink || `https://drive.google.com/file/d/${cleanFileId}/view`;
            return `## 📄 ${file.name}\n\nPDF downloaded but could not analyze.\n\n**View in Drive:** ${viewLink}`;
        }

        // For text files, download content directly
        const textTypes = ["text/", "application/json", "application/xml"];
        const isText = textTypes.some(t => file.mimeType.includes(t));

        if (isText) {
            console.log(`[Drive] Downloading text file: ${file.name}`);

            const downloadResponse = await fetch(
                `${DRIVE_API_BASE}/files/${cleanFileId}?alt=media`,
                { headers: { Authorization: `Bearer ${accessToken}` } }
            );

            if (downloadResponse.ok) {
                const content = await downloadResponse.text();
                return `## 📄 ${file.name}\n**Type:** ${file.mimeType}\n\n\`\`\`\n${content}\n\`\`\``;
            }
        }

        // For Google Docs
        if (file.mimeType === "application/vnd.google-apps.document") {
            const exportResponse = await fetch(
                `${DRIVE_API_BASE}/files/${cleanFileId}/export?mimeType=text/plain`,
                { headers: { Authorization: `Bearer ${accessToken}` } }
            );

            if (exportResponse.ok) {
                const content = await exportResponse.text();
                return `## 📄 ${file.name}\n**Type:** Google Doc\n\n${content}`;
            }
        }

        // Fallback - provide link
        const viewLink = file.webViewLink || `https://drive.google.com/file/d/${cleanFileId}/view`;
        return `## 📄 ${file.name}\n**Type:** ${file.mimeType}\n\nThis file type cannot be read directly.\n\n**View in Drive:** ${viewLink}`;

    } catch (error: any) {
        console.error(`[Drive Function] Read failed:`, error);
        return `❌ Error reading file: ${error.message || error}\n\nView in Drive: https://drive.google.com/file/d/${cleanFileId}/view`;
    }
}

/**
 * AI Tool: Delete Vault File
 */
export const deleteVaultFileSchema = {
    name: "delete_vault_file",
    description: "Delete a specific file from the Kompanion Vault by its ID.",
    parameters: {
        type: "object",
        properties: {
            fileId: { type: "string", description: "The ID of the file to delete." },
            reason: { type: "string", description: "The reason for deletion." },
        },
        required: ["fileId"],
    },
};

export async function executeDeleteVaultFile(args: { fileId: string; reason?: string }): Promise<string> {
    try {
        await deleteDriveFile(args.fileId);
        return `✅ Successfully deleted file from vault. Reason: ${args.reason || "Not specified"}`;
    } catch (error: any) {
        return `❌ Error deleting file: ${error.message || error}`;
    }
}
