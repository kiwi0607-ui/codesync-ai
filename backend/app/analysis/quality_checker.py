
import ast
import re


class QualityChecker:

    MAX_FUNCTION_LINES = 50
    MAX_PARAMETERS = 5
    MAX_LINE_LENGTH = 79

    def check(self, code: str) -> dict:

        issues = []

        try:
            tree = ast.parse(code)

        except SyntaxError:
            return {
                "success": False,
                "issues": [],
                "message": "Resolve syntax errors first."
            }

        def add_issue(
            rule, line, column, message, hint,
            severity="warning"
        ):
            issues.append({
                "rule": rule,
                "type": "QualityIssue",
                "severity": severity,
                "line": line,
                "column": column,
                "message": message,
                "hint": hint
            })

        # Collect referenced names
        used_names = {
            node.id
            for node in ast.walk(tree)
            if isinstance(node, ast.Name)
            and isinstance(node.ctx, ast.Load)
        }

        for node in ast.walk(tree):

            # Rule 1: Potentially unused imports
            if isinstance(node, (ast.Import, ast.ImportFrom)):

                for alias in node.names:

                    if alias.name == "*":
                        add_issue(
                            "WILDCARD_IMPORT",
                            node.lineno,
                            node.col_offset + 1,
                            "Wildcard import detected.",
                            "Import only the names you need."
                        )
                        continue

                    if (
                        isinstance(node, ast.ImportFrom)
                        and node.module == "__future__"
                    ):
                        continue

                    name = (
                        alias.asname
                        or alias.name.split(".")[0]
                    )

                    if name not in used_names:
                        add_issue(
                            "UNUSED_IMPORT",
                            node.lineno,
                            node.col_offset + 1,
                            f"Import '{name}' may be unused.",
                            "Remove the import if it is "
                            "not required."
                        )

            # Function quality checks
            if isinstance(
                node,
                (ast.FunctionDef, ast.AsyncFunctionDef)
            ):

                # Rule 2: Function naming convention
                if not re.fullmatch(
                    r"[a-z_][a-z0-9_]*",
                    node.name
                ):
                    add_issue(
                        "FUNCTION_NAMING",
                        node.lineno,
                        node.col_offset + 1,
                        f"Function '{node.name}' does not "
                        "follow snake_case.",
                        "Use lowercase words separated "
                        "by underscores."
                    )

                # Rule 3: Long functions
                function_length = (
                    (node.end_lineno or node.lineno)
                    - node.lineno + 1
                )

                if function_length > self.MAX_FUNCTION_LINES:
                    add_issue(
                        "LONG_FUNCTION",
                        node.lineno,
                        node.col_offset + 1,
                        f"Function '{node.name}' contains "
                        f"{function_length} lines.",
                        "Consider dividing the function "
                        "into smaller reusable functions."
                    )

                # Rule 4: Excessive parameters
                parameters = (
                    node.args.posonlyargs
                    + node.args.args
                    + node.args.kwonlyargs
                )

                parameter_count = len([
                    arg for arg in parameters
                    if arg.arg not in ("self", "cls")
                ])

                parameter_count += int(
                    node.args.vararg is not None
                )

                parameter_count += int(
                    node.args.kwarg is not None
                )

                if parameter_count > self.MAX_PARAMETERS:
                    add_issue(
                        "TOO_MANY_PARAMETERS",
                        node.lineno,
                        node.col_offset + 1,
                        f"Function '{node.name}' has "
                        f"{parameter_count} parameters.",
                        "Consider grouping related parameters "
                        "or simplifying the function."
                    )

                # Rule 5: Missing function docstring
                if (
                    not node.name.startswith("_")
                    and not ast.get_docstring(node)
                ):
                    add_issue(
                        "MISSING_DOCSTRING",
                        node.lineno,
                        node.col_offset + 1,
                        f"Function '{node.name}' has "
                        "no docstring.",
                        "Add a short description of the "
                        "function's purpose.",
                        severity="info"
                    )

            # Class quality checks
            if isinstance(node, ast.ClassDef):

                # Rule 6: Class naming
                if not re.fullmatch(
                    r"[A-Z][a-zA-Z0-9]*",
                    node.name
                ):
                    add_issue(
                        "CLASS_NAMING",
                        node.lineno,
                        node.col_offset + 1,
                        f"Class '{node.name}' does not "
                        "follow PascalCase.",
                        "Capitalize each word in the "
                        "class name."
                    )

                if (
                    not node.name.startswith("_")
                    and not ast.get_docstring(node)
                ):
                    add_issue(
                        "MISSING_DOCSTRING",
                        node.lineno,
                        node.col_offset + 1,
                        f"Class '{node.name}' has "
                        "no docstring.",
                        "Document the responsibility "
                        "of this class.",
                        severity="info"
                    )

            # Rule 7: Bare exception handling
            if isinstance(node, ast.ExceptHandler):

                if node.type is None:
                    add_issue(
                        "BARE_EXCEPT",
                        node.lineno,
                        node.col_offset + 1,
                        "Bare except clause detected.",
                        "Catch a specific exception type "
                        "instead of every exception."
                    )

        # Rule 8: Long lines
        for line_number, line in enumerate(
            code.splitlines(), start=1
        ):

            if len(line) > self.MAX_LINE_LENGTH:
                add_issue(
                    "LONG_LINE",
                    line_number,
                    self.MAX_LINE_LENGTH + 1,
                    f"Line contains {len(line)} characters.",
                    "Consider splitting the line "
                    "for better readability.",
                    severity="info"
                )

        issues.sort(
            key=lambda issue: (
                issue["line"],
                issue["column"]
            )
        )

        warnings = sum(
            issue["severity"] == "warning"
            for issue in issues
        )

        information = sum(
            issue["severity"] == "info"
            for issue in issues
        )

        quality_score = max(
            0,
            100 - warnings * 5 - information * 2
        )

        return {
            "success": True,
            "quality_score": quality_score,
            "total_issues": len(issues),
            "warnings": warnings,
            "information": information,
            "issues": issues
        }
