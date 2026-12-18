// send requests to the express server
export async function request(path, method = "GET", data) {
    const response = await fetch(`/api${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(data === undefined ? {} : { body: JSON.stringify(data) })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Something went wrong.");
    return result;
}
