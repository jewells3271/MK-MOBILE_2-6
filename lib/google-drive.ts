import { getAccessToken } from "./google-oauth";

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const VAULT_FOLDER_NAME = "Kompanion Vault";

export interface DriveFile {
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
    createdTime?: string;
}

/**
 * Find or create the "Kompanion Vault" folder
 * If created, the folder is made shareable via link
 */
export async function getOrCreateVaultFolder(): Promise<string> {
    try {
        const accessToken = await getAccessToken();
        if (!accessToken) throw new Error("Not authenticated");

        // 1. Search for existing folder
        const searchUrl = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
            `name = '${VAULT_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
        )}&fields=files(id)`;

        const searchRes = await fetch(searchUrl, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        const searchData = await searchRes.json();

        if (searchData.files && searchData.files.length > 0) {
            console.log(`[Drive] Found existing '${VAULT_FOLDER_NAME}' folder`);
            return searchData.files[0].id;
        }

        // 2. Create folder if not found
        console.log(`[Drive] Creating '${VAULT_FOLDER_NAME}' folder...`);
        const createRes = await fetch(`${DRIVE_API_BASE}/files`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                name: VAULT_FOLDER_NAME,
                mimeType: "application/vnd.google-apps.folder",
            }),
        });

        const createData = await createRes.json();
        const folderId = createData.id;

        // 3. Make the folder shareable (anyone with link can view)
        console.log(`[Drive] Making '${VAULT_FOLDER_NAME}' folder shareable...`);
        try {
            await fetch(`${DRIVE_API_BASE}/files/${folderId}/permissions`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    role: "reader",
                    type: "anyone",
                }),
            });
            console.log(`[Drive] Folder is now shareable via link`);
        } catch (permError) {
            // Permission setting is optional - don't fail if it doesn't work
            console.warn(`[Drive] Could not set sharing permissions:`, permError);
        }

        return folderId;
    } catch (error) {
        console.error("[Drive] Error getting/creating vault folder:", error);
        throw error;
    }
}

/**
 * List files in the Kompanion Vault
 */
export async function listVaultFiles(): Promise<DriveFile[]> {
    try {
        const folderId = await getOrCreateVaultFolder();
        const accessToken = await getAccessToken();

        const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
            `'${folderId}' in parents and trashed = false`
        )}&fields=files(id, name, mimeType, webViewLink, createdTime)&orderBy=createdTime desc`;

        const response = await fetch(url, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!response.ok) throw new Error("Failed to list files");

        const data = await response.json();
        return data.files || [];
    } catch (error) {
        console.error("[Drive] Failed to list vault files:", error);
        throw error;
    }
}

/**
 * Upload a file to the Kompanion Vault
 */
export async function uploadToVault(
    fileName: string,
    mimeType: string,
    base64Data: string
): Promise<DriveFile> {
    try {
        const folderId = await getOrCreateVaultFolder();
        const accessToken = await getAccessToken();

        // Use multipart upload for metadata + media
        const boundary = "foo_bar_baz";
        const delimiter = `--${boundary}`;
        const closeDelimiter = `--${boundary}--`;

        const metadata = {
            name: fileName,
            parents: [folderId],
        };

        const multipartBody =
            delimiter + "\r\n" +
            "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
            JSON.stringify(metadata) + "\r\n" +
            delimiter + "\r\n" +
            "Content-Transfer-Encoding: base64\r\n" +
            "Content-Type: " + mimeType + "\r\n\r\n" +
            base64Data + "\r\n" +
            closeDelimiter;

        const response = await fetch(
            `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": `multipart/related; boundary=${boundary}`,
                },
                body: multipartBody,
            }
        );

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || "Upload failed");
        }

        return await response.json();
    } catch (error) {
        console.error("[Drive] Upload error:", error);
        throw error;
    }
}

/**
 * Delete a file from Drive
 */
export async function deleteDriveFile(fileId: string): Promise<void> {
    try {
        const accessToken = await getAccessToken();
        const response = await fetch(`${DRIVE_API_BASE}/files/${fileId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!response.ok && response.status !== 204) {
            throw new Error("Delete failed");
        }
    } catch (error) {
        console.error("[Drive] Delete error:", error);
        throw error;
    }
}

/**
 * Get file metadata - using query approach that works with listVaultFiles
 */
export async function getFileMetadata(fileId: string): Promise<DriveFile & { size?: string }> {
    try {
        const accessToken = await getAccessToken();
        if (!accessToken) throw new Error("Not authenticated - no access token");

        const cleanFileId = fileId.trim().replace(/['"]/g, '');
        console.log(`[Drive] Getting metadata for file: "${cleanFileId}"`);

        // Use a query to find the file - same pattern as listVaultFiles which works
        const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
            `'${cleanFileId}' = id and trashed = false`
        )}&fields=files(id,name,mimeType,webViewLink,createdTime,size)`;

        console.log(`[Drive] Metadata query URL: ${url}`);

        const response = await fetch(url, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });

        console.log(`[Drive] Response status: ${response.status}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[Drive] Metadata error:", errorText);
            throw new Error(`Failed to query file metadata (${response.status})`);
        }

        const data = await response.json();
        console.log(`[Drive] Query result:`, data);

        if (!data.files || data.files.length === 0) {
            throw new Error(`File not found: ${cleanFileId}`);
        }

        return data.files[0];
    } catch (error) {
        console.error("[Drive] Get metadata error:", error);
        throw error;
    }
}

/**
 * Read file contents from Drive
 * For text files: returns the text content
 * For Google Docs: exports as plain text
 * For binary files: returns a message with the download link
 */
export async function readDriveFile(fileId: string): Promise<{ content: string; mimeType: string; name: string }> {
    try {
        const accessToken = await getAccessToken();

        // First get file metadata to determine type
        const metadata = await getFileMetadata(fileId);
        const mimeType = metadata.mimeType;
        const name = metadata.name;

        console.log(`[Drive] Reading file: ${name} (${mimeType})`);

        // Handle Google Docs - export as plain text
        if (mimeType === "application/vnd.google-apps.document") {
            const response = await fetch(
                `${DRIVE_API_BASE}/files/${fileId}/export?mimeType=text/plain`,
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                }
            );
            if (!response.ok) throw new Error("Failed to export Google Doc");
            const content = await response.text();
            return { content, mimeType: "text/plain", name };
        }

        // Handle Google Sheets - export as CSV
        if (mimeType === "application/vnd.google-apps.spreadsheet") {
            const response = await fetch(
                `${DRIVE_API_BASE}/files/${fileId}/export?mimeType=text/csv`,
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                }
            );
            if (!response.ok) throw new Error("Failed to export Google Sheet");
            const content = await response.text();
            return { content, mimeType: "text/csv", name };
        }

        // Handle text-based files
        const textMimeTypes = [
            "text/plain",
            "text/html",
            "text/css",
            "text/javascript",
            "application/json",
            "application/xml",
            "text/xml",
            "text/markdown",
            "text/csv",
        ];

        if (textMimeTypes.some(t => mimeType.startsWith(t) || mimeType.includes("text"))) {
            const response = await fetch(
                `${DRIVE_API_BASE}/files/${fileId}?alt=media`,
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                }
            );
            if (!response.ok) throw new Error("Failed to download file");
            const content = await response.text();
            return { content, mimeType, name };
        }

        // Handle PDFs - download as base64 for Gemini to analyze
        if (mimeType === "application/pdf") {
            console.log(`[Drive] Downloading PDF for Gemini analysis: ${name}`);
            const response = await fetch(
                `${DRIVE_API_BASE}/files/${fileId}?alt=media`,
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                }
            );
            if (!response.ok) throw new Error("Failed to download PDF");

            const arrayBuffer = await response.arrayBuffer();
            const bytes = new Uint8Array(arrayBuffer);
            let binary = '';
            for (let i = 0; i < bytes.length; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            const base64 = btoa(binary);

            // Return with base64Data for Gemini processing
            return {
                content: `__PDF_BASE64__:${base64}`,
                mimeType,
                name,
            };
        }

        // Handle images - provide link for now
        if (mimeType.startsWith("image/")) {
            const viewLink = metadata.webViewLink || `https://drive.google.com/file/d/${fileId}/view`;
            return {
                content: `[Image: ${name}]\nType: ${mimeType}\nView here: ${viewLink}`,
                mimeType,
                name,
            };
        }

        // For other binary files, return info with link
        const viewLink = metadata.webViewLink || `https://drive.google.com/file/d/${fileId}/view`;
        return {
            content: `This is a binary file (${mimeType}). You can view it here: ${viewLink}`,
            mimeType,
            name,
        };
    } catch (error) {
        console.error("[Drive] Read file error:", error);
        throw error;
    }
}

