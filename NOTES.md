# Swades AI Assignment - Test Evaluation Harness

## Summary
This project evaluates the performance of LLMs extracting structured clinical data from transcripts. 
We migrated the inference engine to use the **Groq API** with the `llama-3.3-70b-versatile` model due to rate-limit issues with the previous API. 

## Approach
- **LLM Integration:** `groq-sdk` is used to communicate with Groq. The strict JSON schema is enforced using prompt engineering and Groq's `json_object` response format.
- **Evaluation Strategy:** We use zero_shot, few_shot, and chain-of-thought (cot) strategies.
- **Concurrency & Rate Limits:** The `RunnerService` implements a strict delay between requests and a robust exponential backoff retry mechanism (handling `429 Too Many Requests`) to stay within the free tier Token-Per-Minute (TPM) limits.

## Results
A complete 3-strategy CLI run was executed. The output tables are saved in the `results/` folder.

## Setup Instructions
```bash
# 1. Install dependencies
bun install

# 2. Add your Groq API key to apps/server/.env
# GROQ_API_KEY="your-key-here"

# 3. Run the evaluation
bun run eval -- --strategy=zero_shot
```
