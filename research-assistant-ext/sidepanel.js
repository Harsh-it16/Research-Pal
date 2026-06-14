document.addEventListener('DOMContentLoaded', () => {
    chrome.storage.local.get(["researchNotes", "summaryMode"], function(result){
        if(result.researchNotes){
            document.getElementById("notes").value = result.researchNotes;
            updateCharCount();
        }
        
        // Set toggle mode (default: continue)
        const mode = result.summaryMode || "continue";
        setSummaryMode(mode);
    });

    // Character counter
    const notes = document.getElementById("notes");
    notes.addEventListener("input", updateCharCount);

    document.getElementById('summarizeBtn').addEventListener('click', summarzeText);
    document.getElementById('saveNotesBtn').addEventListener('click', saveNotes);
    document.getElementById('toggleBtn').addEventListener('click', toggleMode);
    document.getElementById('resetBtn').addEventListener('click', resetResults);
    document.getElementById('copyBtn').addEventListener('click', copyResults);
    
});

function updateCharCount() {
    const notes = document.getElementById("notes");
    const charCount = document.getElementById("charCount");
    charCount.textContent = `${notes.value.length} chars`;
}

function setSummaryMode(mode) {
    chrome.storage.local.set({summaryMode: mode});
    
    const toggleBtn = document.getElementById('toggleBtn');
    const modeDisplay = document.getElementById('modeDisplay');
    
    if(mode === "continue") {
        toggleBtn.textContent = "🔄 Continue";
        modeDisplay.textContent = "Continue (append results)";
    } else {
        toggleBtn.textContent = "🔄 Start Fresh";
        modeDisplay.textContent = "Start Fresh (clear before new summary)";
    }
}

function toggleMode() {
    chrome.storage.local.get(["summaryMode"], function(result){
        const currentMode = result.summaryMode || "continue";
        const newMode = currentMode === "continue" ? "fresh" : "continue";
        setSummaryMode(newMode);
    });
}

function resetResults() {
    document.getElementById("results").innerHTML = '<div class="empty-state">💡 No summaries generated yet.<br>Click <b>Summarize</b> to begin.</div>';
}

async function summarzeText() {
    try{
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        const [{result}] = await chrome.scripting.executeScript({
            target: {tabId: tab.id},
            function: () => window.getSelection().toString()
        });

        if(!result){
            showResult("Please select some text to summarize.");
            return;
        }

        const response = await fetch('http://localhost:8080/api/research/process', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({content: result, operation: 'summarize'})
        });

        if(!response.ok){
            throw new Error(`API Error: ${response.status}`);
        }

        const text = await response.text();
        
        // Check summary mode
        chrome.storage.local.get(["summaryMode"], function(result){
            const mode = result.summaryMode || "continue";
            if(mode === "fresh") {
                // Clear previous results before showing new ones
                document.getElementById("results").innerHTML = `<div class="result-item"><div class="result-content">${text.replace(/\n/g, "<br>")}</div></div>`;
            } else {
                // Append to existing results
                showResult(text.replace(/\n/g, "<br>"));
            }
        });

    } catch(error){
        showResult("Error " + error.message);
    }
}

async function saveNotes() {
    const notes = document.getElementById("notes").value;
    chrome.storage.local.set({researchNotes: notes}, function(){
        alert("Notes saved successfully!");
    });
}

function showResult(content){
    const resultsDiv = document.getElementById("results");
    // Remove empty state if it exists
    const emptyState = resultsDiv.querySelector(".empty-state");
    if(emptyState) {
        emptyState.remove();
    }
    const newItem = document.createElement("div");
    newItem.className = "result-item";
    newItem.innerHTML = `<div class="result-content">${content}</div>`;
    resultsDiv.appendChild(newItem);
}

function copyResults() {
    const resultsDiv = document.getElementById("results");
    const resultItems = resultsDiv.querySelectorAll(".result-item");
    
    if(resultItems.length === 0) {
        alert("No results to copy!");
        return;
    }

    let textToCopy = "";
    resultItems.forEach(item => {
        textToCopy += item.innerText + "\n\n";
    });

    navigator.clipboard.writeText(textToCopy).then(() => {
        alert("Results copied to clipboard!");
    }).catch(() => {
        alert("Failed to copy results.");
    });
}