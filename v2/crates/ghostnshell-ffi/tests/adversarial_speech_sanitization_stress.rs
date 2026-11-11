use ghostnshell_ffi::host_runtime::sanitize_speech_text;

#[test]
fn test_unclosed_thought_and_think_tags_streaming() {
    // 1. Pure unclosed thought/think streaming traces -> empty
    assert_eq!(sanitize_speech_text("<thought>Thinking in progress..."), "");
    assert_eq!(
        sanitize_speech_text("<think>Streaming tokens one by one..."),
        ""
    );
    assert_eq!(
        sanitize_speech_text("<THOUGHT>Uppercase streaming thought..."),
        ""
    );
    assert_eq!(
        sanitize_speech_text("<THINK>Uppercase streaming think..."),
        ""
    );

    // 2. Trailing unclosed thought after valid user text -> text preserved, trailing thought stripped
    assert_eq!(
        sanitize_speech_text("Hello companion! <thought>thinking in the background"),
        "Hello companion!"
    );
    assert_eq!(
        sanitize_speech_text("Working on it! <think>analyzing code stream..."),
        "Working on it!"
    );

    // 3. Completed thought followed by unclosed think
    assert_eq!(
        sanitize_speech_text(
            "<thought>Step 1</thought> Intermediate text. <think>Still streaming Step 2..."
        ),
        "Intermediate text."
    );

    // 4. Completed think followed by valid dialogue
    assert_eq!(
        sanitize_speech_text("<think>Done pondering</think> Here is your answer!"),
        "Here is your answer!"
    );

    // 5. Mixed multiline thought blocks
    assert_eq!(
        sanitize_speech_text("<thought>\nLine 1\nLine 2\n</thought>\nFinal visible answer."),
        "Final visible answer."
    );
}

#[test]
fn test_bracket_preservation_and_non_telemetry_arrays() {
    // 1. Array index and multi-dimensional brackets
    assert_eq!(
        sanitize_speech_text("Normal array[0] and [1, 2] reference"),
        "Normal array[0] and [1, 2] reference"
    );
    assert_eq!(
        sanitize_speech_text("Matrix lookup: grid[row[i]][col[j]]"),
        "Matrix lookup: grid[row[i]][col[j]]"
    );

    // 2. Bracketed numbers, sets, and ranges
    assert_eq!(
        sanitize_speech_text("Allowed range is [10, 20] or [100, 200]"),
        "Allowed range is [10, 20] or [100, 200]"
    );

    // 3. Non-telemetry bracketed labels
    assert_eq!(
        sanitize_speech_text("See [Note: remember the milk] for details"),
        "See [Note: remember the milk] for details"
    );
    assert_eq!(
        sanitize_speech_text("Markdown link [click here](https://example.com)"),
        "Markdown link [click here](https://example.com)"
    );

    // 4. False-positive resistance: [Attachment] vs [Attached file: ...]
    assert_eq!(
        sanitize_speech_text("Check out the [Attachment] section."),
        "Check out the [Attachment] section."
    );
}

#[test]
fn test_multiline_and_complex_ooda_tags() {
    // 1. Standard OODA workspace shifts & sensory captures
    assert_eq!(
        sanitize_speech_text("[OODA Workspace Shift hash=12345] I noticed you switched windows."),
        "I noticed you switched windows."
    );
    assert_eq!(
        sanitize_speech_text("[Desktop Screenshot width=1920 height=1080] Your layout is clean."),
        "Your layout is clean."
    );
    assert_eq!(
        sanitize_speech_text("[Live Screen Share active=true] Broadcast running smoothly."),
        "Broadcast running smoothly."
    );
    assert_eq!(
        sanitize_speech_text("[Attached file: notes.txt] I reviewed your notes."),
        "I reviewed your notes."
    );

    // 2. Multiline OODA blocks
    assert_eq!(
        sanitize_speech_text(
            "[OODA Workspace Shift\nhash=98765\napp=vscode] Coding mode detected!"
        ),
        "Coding mode detected!"
    );
    assert_eq!(
        sanitize_speech_text("[Desktop Screenshot\nw=1920\nh=1080]\nVisual state captured."),
        "Visual state captured."
    );
}

#[test]
fn test_provider_headers_and_prefix_stripping() {
    // 1. Standard LLM provider headers
    assert_eq!(
        sanitize_speech_text("[gemini-1.5-pro] Hello from Gemini!"),
        "Hello from Gemini!"
    );
    assert_eq!(
        sanitize_speech_text("[claude-3-5-sonnet]: I am Claude."),
        "I am Claude."
    );
    assert_eq!(
        sanitize_speech_text("[openai:gpt-4o]: Direct OpenAI reply."),
        "Direct OpenAI reply."
    );
    assert_eq!(
        sanitize_speech_text("[deepseek-r1]: Calculation finished."),
        "Calculation finished."
    );
    assert_eq!(
        sanitize_speech_text("[anthropic/claude-3.5-sonnet] Affirmed."),
        "Affirmed."
    );
    assert_eq!(
        sanitize_speech_text("[ollama:llama3] Local response ready."),
        "Local response ready."
    );
    assert_eq!(
        sanitize_speech_text("[system]: Instructions followed."),
        "Instructions followed."
    );
    assert_eq!(
        sanitize_speech_text("[assistant]: At your service."),
        "At your service."
    );
    assert_eq!(
        sanitize_speech_text("[bot] - Automated notification."),
        "Automated notification."
    );

    // 2. Leading colons, em-dashes, and spaces cleanup
    assert_eq!(
        sanitize_speech_text("[claude]: — Ready when you are."),
        "Ready when you are."
    );
    assert_eq!(
        sanitize_speech_text("[gemini-1.5-flash] : - Greeting here."),
        "Greeting here."
    );
}

#[test]
fn test_empty_string_collapse_behavior() {
    // 1. Text composed strictly of telemetry or reasoning traces collapses to empty string
    assert_eq!(
        sanitize_speech_text("[OODA Workspace Shift hash=12345]"),
        ""
    );
    assert_eq!(sanitize_speech_text("<thought>just thinking</thought>"), "");
    assert_eq!(
        sanitize_speech_text("<think>internal monologue</think>"),
        ""
    );
    assert_eq!(
        sanitize_speech_text("[gemini-1.5-pro]: <thought>only thoughts</thought>"),
        ""
    );
    assert_eq!(
        sanitize_speech_text("[claude-3-5-sonnet]: [Desktop Screenshot width=1920 height=1080] <think>streaming</think>"),
        ""
    );
    assert_eq!(
        sanitize_speech_text("[Live Screen Share active=true][Attached file: test.rs]"),
        ""
    );

    // 2. Whitespace and empty inputs
    assert_eq!(sanitize_speech_text(""), "");
    assert_eq!(sanitize_speech_text("   \n\t  "), "");
    assert_eq!(sanitize_speech_text("\n\n\n"), "");
}
