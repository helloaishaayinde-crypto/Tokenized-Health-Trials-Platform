# 🩺 Tokenized Health Trials Platform

Welcome to a revolutionary Web3 solution for virtual health trials! This project uses the Stacks blockchain to create a tokenized reward system for patients, ensuring fair compensation and complete transparency in how their health data is used. By leveraging blockchain, we address real-world issues like data privacy concerns, unfair reward distribution, and lack of trust in clinical trials.

## ✨ Features

🔒 Secure patient registration with anonymous identities  
💰 Tokenized rewards (using a custom STX-based token) for participation milestones  
📊 Transparent data usage tracking via immutable logs  
🧪 Trial creation and management for researchers  
✅ Milestone verification to automate payouts  
🚫 Dispute resolution for data misuse claims  
📈 Governance voting for platform improvements  
🔍 Public audit trails for all transactions and data interactions  

## 🛠 How It Works

This platform involves 8 smart contracts written in Clarity to handle various aspects of virtual health trials. Here's a high-level overview:

1. **PatientRegistry.clar**: Handles patient onboarding, storing hashed identities and consent agreements.  
2. **TrialManager.clar**: Allows researchers to create new trials, define milestones, and allocate reward pools.  
3. **RewardToken.clar**: A fungible token contract (FT) for issuing and managing reward tokens backed by STX.  
4. **DataSubmission.clar**: Enables patients to submit encrypted data hashes, triggering milestone checks.  
5. **UsageTracker.clar**: Logs every instance of data access or usage by researchers, ensuring transparency.  
6. **EscrowVault.clar**: Holds reward funds in escrow until milestones are verified.  
7. **DisputeResolver.clar**: Manages disputes over data usage or rewards, with oracle integration for evidence.  
8. **GovernanceDAO.clar**: Allows token holders to vote on platform rules, upgrades, or fund allocations.  

**For Patients**  
- Register via PatientRegistry with a hashed ID and sign consent.  
- Join a trial through TrialManager.  
- Submit data milestones using DataSubmission (e.g., daily health logs).  
- Earn rewards automatically from EscrowVault upon verification.  
- Track your data's usage in real-time via UsageTracker.  
- Claim disputes if data is misused using DisputeResolver.  

**For Researchers/Trial Organizers**  
- Create a trial in TrialManager, specifying milestones and reward amounts.  
- Fund the escrow in EscrowVault with STX or tokens.  
- Access patient data hashes (with consent) and log usage in UsageTracker.  
- Verify milestones to release rewards.  
- Participate in governance votes via GovernanceDAO for platform decisions.  

**Transparency and Rewards**  
- All data interactions are logged immutably on the blockchain.  
- Rewards are tokenized and distributed fairly based on participation levels.  
- Patients can withdraw earned tokens via RewardToken functions.  