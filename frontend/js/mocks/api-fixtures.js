/**
 * SecurePixel — Development-Only Mock Fixtures
 * STRICTLY FOR UI LAYOUT TESTING WHEN devMockMode IS EXPLICITLY ENABLED.
 * Never used silently in place of the backend API, and never implies working
 * cryptography or real steganography.
 */

export function createMockHideResponse() {
  return Promise.reject(
    new Error(
      "Mock preview mode is disabled for real encryption safety. Run the FastAPI backend to perform AES-256-GCM encryption and OpenCV adaptive-LSB embedding."
    )
  );
}

export function createMockExtractResponse() {
  return Promise.reject(
    new Error(
      "Mock preview mode is disabled for real decryption safety. Run the FastAPI backend to extract and authenticate hidden payloads."
    )
  );
}
