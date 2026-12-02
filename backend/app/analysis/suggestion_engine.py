
from app.analysis.ast_engine import ASTEngine
from app.analysis.syntax_checker import SyntaxChecker
from app.analysis.logic_checker import LogicChecker
from app.analysis.quality_checker import QualityChecker
from app.analysis.complexity_analyzer import ComplexityAnalyzer


class SuggestionEngine:

    MAX_CODE_LENGTH = 20000

    SEVERITY_PRIORITY = {
        "error": 0,
        "warning": 1,
        "info": 2
    }

    def generate_progressive_hints(self, issue):

        return [
            {
                "level": 1,
                "title": "Identify the problem",
                "hint": (
                    f"Review line {issue.get('line', 1)}. "
                    f"{issue.get('message', '')}"
                )
            },
            {
                "level": 2,
                "title": "Understand the approach",
                "hint": issue.get(
                    "hint",
                    "Review the related code carefully."
                )
            },
            {
                "level": 3,
                "title": "Verify your improvement",
                "hint": (
                    "Apply your proposed correction and "
                    "test normal inputs, edge cases, and "
                    "unexpected inputs where applicable."
                )
            }
        ]

    def prioritize_issues(self, issues):

        return sorted(
            issues,
            key=lambda issue: (
                self.SEVERITY_PRIORITY.get(
                    issue.get("severity"), 3
                ),
                issue.get("line", 1),
                issue.get("column", 1)
            )
        )

    def summarize_issues(self, issues):

        return {
            "total_issues": len(issues),
            "errors": sum(
                issue.get("severity") == "error"
                for issue in issues
            ),
            "warnings": sum(
                issue.get("severity") == "warning"
                for issue in issues
            ),
            "information": sum(
                issue.get("severity") == "info"
                for issue in issues
            )
        }

    def prepare_suggestions(self, issues):

        suggestions = []

        for index, issue in enumerate(issues, start=1):

            suggestion = {
                **issue,
                "id": f"suggestion-{index}",
                "progressive_hints":
                    self.generate_progressive_hints(issue)
            }

            suggestions.append(suggestion)

        return suggestions

    def analyze(self, code: str) -> dict:

        if not isinstance(code, str):
            return {
                "success": False,
                "message": "Code must be a string."
            }

        if not code.strip():
            return {
                "success": False,
                "message": "Enter Python code to analyze."
            }

        if len(code) > self.MAX_CODE_LENGTH:
            return {
                "success": False,
                "message": (
                    "Code exceeds the maximum analysis "
                    "limit of 20000 characters."
                )
            }

        try:

            # Step 1: Syntax validation
            syntax_result = SyntaxChecker().check(code)

            if not syntax_result["valid"]:

                issues = self.prioritize_issues(
                    syntax_result["errors"]
                )

                return {
                    "success": True,
                    "syntax_valid": False,
                    "analysis_complete": False,
                    "language": "python",
                    "engine": "CodeSync Rule-Based Engine",
                    "summary": self.summarize_issues(issues),
                    "structure": None,
                    "quality_score": None,
                    "complexity": None,
                    "suggestions":
                        self.prepare_suggestions(issues),
                    "message": (
                        "Resolve syntax errors before "
                        "continuing with full analysis."
                    )
                }

            # Step 2: Extract code structure
            ast_result = ASTEngine().analyze(code)

            # Step 3: Logical analysis
            logic_result = LogicChecker().check(code)

            # Step 4: Code quality analysis
            quality_result = QualityChecker().check(code)

            # Step 5: Complexity analysis
            complexity_result = (
                ComplexityAnalyzer().analyze(code)
            )

            results = [
                ast_result,
                logic_result,
                quality_result,
                complexity_result
            ]

            if not all(
                result.get("success")
                for result in results
            ):
                return {
                    "success": False,
                    "message": "Full analysis could not be completed."
                }

            # Step 6: Combine all detected issues
            issues = (
                logic_result["issues"]
                + quality_result["issues"]
            )

            # Step 7: Prioritize findings
            issues = self.prioritize_issues(issues)

            # Step 8: Generate progressive hints
            suggestions = self.prepare_suggestions(issues)

            summary = self.summarize_issues(issues)

            return {
                "success": True,
                "syntax_valid": True,
                "analysis_complete": True,
                "language": "python",
                "engine": "CodeSync Rule-Based Engine",
                "summary": summary,
                "structure": ast_result["information"],
                "quality_score":
                    quality_result["quality_score"],
                "complexity": complexity_result,
                "suggestions": suggestions,
                "message": (
                    "Analysis completed successfully."
                    if issues
                    else "No issues detected by current rules."
                )
            }

        except (RecursionError, MemoryError):
            return {
                "success": False,
                "message": (
                    "Code is too complex for the "
                    "current analysis engine."
                )
            }
